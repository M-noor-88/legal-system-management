<?php

namespace App\Domain\Finance\Services;

use App\Domain\Cases\Services\NumberGenerator;
use App\Enums\ContractStatus;
use App\Enums\InstallmentStatus;
use App\Events\Finance\ContractApproved;
use App\Events\Finance\ContractRejected;
use App\Models\Client;
use App\Models\FeeContract;
use App\Models\LegalCase;
use App\Models\User;
use App\Support\Audit\AuditEvent;
use App\Support\Concurrency\Locks;
use App\Support\Integrity\Ownership;
use Illuminate\Support\Facades\DB;

class FeeContractService
{
    /** Saudi VAT rate (ZATCA). */
    public const VAT_RATE = 0.15;

    /** The same rate in basis points of a halala calculation: 15 / 100. */
    private const VAT_PERCENT = 15;

    /**
     * Create a fee contract and its auto-generated installment schedule.
     */
    public function create(array $data): FeeContract
    {
        $this->assertCaseBelongsToClient($data['client_id'] ?? null, $data['case_id'] ?? null);

        return NumberGenerator::retryOnDuplicate(fn () => DB::transaction(function () use ($data) {
            $contract = FeeContract::create(array_merge($data, [
                'contract_number' => NumberGenerator::nextContract(),
                'status'          => ContractStatus::PendingApproval->value,
            ]));

            $this->generateInstallments($contract);

            return $contract->load('installments');
        }));
    }

    /**
     * Update an editable (pending) contract and rebuild its schedule.
     * The status is re-checked on the locked row: an approval that landed a
     * second earlier must not have its schedule rebuilt under it.
     */
    public function update(FeeContract $contract, array $data): FeeContract
    {
        $this->assertCaseBelongsToClient($contract->client_id, $data['case_id'] ?? null);

        return DB::transaction(function () use ($contract, $data) {
            $locked = Locks::fresh($contract);

            abort_unless(
                $locked->status === ContractStatus::PendingApproval,
                422,
                'لا يمكن تعديل العقد بعد اعتماده أو تغيير حالته',
            );

            unset($data['client_id']);
            $locked->update($data);
            $locked->installments()->delete();
            $this->generateInstallments($locked->fresh());

            return $locked->load('installments');
        });
    }

    /**
     * Generate the installment rows for a contract based on its amount,
     * tax mode and installment count.
     */
    public function generateInstallments(FeeContract $contract): void
    {
        $rows = $this->buildSchedule(
            (float) $contract->amount,
            (bool) $contract->tax_inclusive,
            (int) $contract->installments_count,
        );

        foreach ($rows as $row) {
            $contract->installments()->create($row);
        }
    }

    /**
     * Pure schedule calculator — returns the installment rows without persisting.
     * Mirrors the frontend `computeSchedule()` in resources/js/lib/contracts.ts.
     *
     * Computed in integer halalas, never floats, so the parts reconcile to the
     * whole exactly:
     *  - tax-exclusive: the amount is the NET; it is split equally (the last row
     *    absorbs the remainder) and 15% is added per row.
     *  - tax-inclusive: the amount is the GRAND TOTAL the client agreed to pay;
     *    it is split equally and each row's total is decomposed into net + tax.
     *    The totals therefore always sum to the amount, to the halala. Where a
     *    row total cannot be written as net + round(net × 15%), one halala is
     *    moved to a neighbouring row so every row stays exact; only a single
     *    installment with no such decomposition takes tax = total − net.
     *
     * @return array<int, array<string, mixed>>
     */
    public function buildSchedule(float $amount, bool $taxInclusive, int $count): array
    {
        $count  = max(1, $count);
        $amount = (int) round($amount * 100);

        $shares = $this->split($amount, $count);

        if ($taxInclusive) {
            $shares = $this->reachableTotals($shares);
        }

        $rows = [];

        foreach ($shares as $index => $share) {
            if ($taxInclusive) {
                $net = $this->netFor($share) ?? intdiv($share * 100 + 57, 115);
                $tax = $share - $net;
            } else {
                $net = $share;
                $tax = $this->vatOn($net);
            }

            $number = $index + 1;

            $rows[] = [
                'installment_number' => $number,
                'amount_before_tax'  => round($net / 100, 2),
                'tax_amount'         => round($tax / 100, 2),
                'total_amount'       => round(($net + $tax) / 100, 2),
                'due_condition'      => $this->defaultCondition($number, $count),
                'status'             => InstallmentStatus::Pending->value,
            ];
        }

        return $rows;
    }

    /**
     * The client approves from the portal — the contract becomes active and
     * billable, and `client_approved_at` records the client's own click.
     */
    public function approveFromPortal(FeeContract $contract, Client $client): FeeContract
    {
        return $this->approve($contract, [
            'client_approved_at' => now(),
            'approved_via'       => FeeContract::VIA_PORTAL,
            'approved_by'        => null,
        ], $client);
    }

    /**
     * The office records the approval (the client agreed outside the portal).
     * `client_approved_at` is deliberately NOT stamped: the record must never
     * claim the client clicked something they did not.
     */
    public function approveByOffice(FeeContract $contract, User $user): FeeContract
    {
        return $this->approve($contract, [
            'approved_via' => FeeContract::VIA_OFFICE,
            'approved_by'  => $user->id,
        ], $user);
    }

    /**
     * The contract is rejected — it must be re-negotiated as a new contract.
     * A reason is required from either side; the accountant is notified.
     */
    public function reject(FeeContract $contract, string $reason, User|Client|null $actor = null): FeeContract
    {
        $locked = DB::transaction(function () use ($contract, $reason, $actor) {
            $locked = Locks::fresh($contract);
            $locked->status->assertTransitionTo(
                ContractStatus::Rejected,
                'لا يمكن تنفيذ هذا الإجراء — العقد لم يعد بانتظار الموافقة',
            );

            $locked->update([
                'status'           => ContractStatus::Rejected->value,
                'rejection_reason' => $reason,
            ]);

            AuditEvent::record($locked, 'rejected', $actor, ['reason' => $reason]);

            // Dispatched inside the transaction; ShouldDispatchAfterCommit holds
            // it until the commit, so a rollback never notifies anybody.
            event(new ContractRejected($locked));

            return $locked;
        });

        $contract->setRawAttributes($locked->getAttributes(), true);

        return $locked;
    }

    /**
     * The office cancels the contract. Refused while any live invoice of the
     * contract still has a balance to collect — cancelling would leave a debt
     * pointing at a contract that no longer exists. Pending installments stay
     * on the record as history.
     */
    public function cancel(FeeContract $contract, ?User $actor = null): FeeContract
    {
        $locked = DB::transaction(function () use ($contract, $actor) {
            $locked = Locks::fresh($contract);
            $locked->status->assertTransitionTo(
                ContractStatus::Cancelled,
                'لا يمكن تنفيذ هذا الإجراء على العقد في حالته الحالية',
            );

            $open = $this->openInvoiceNumbers($locked);

            abort_if(
                $open !== [],
                422,
                'لا يمكن إلغاء العقد وعليه فواتير لم تُسدَّد بالكامل ('.implode('، ', $open).') — '
                .'ألغِ هذه الفواتير أو سجّل سدادها أولاً.',
            );

            $locked->update(['status' => ContractStatus::Cancelled->value]);

            AuditEvent::record($locked, 'cancelled', $actor);

            return $locked;
        });

        $contract->setRawAttributes($locked->getAttributes(), true);

        return $locked;
    }

    /**
     * Numbers of the contract's live (not soft-deleted) invoices that still
     * have a balance: total above what the receipts collected.
     *
     * @return list<string>
     */
    public function openInvoiceNumbers(FeeContract $contract): array
    {
        return $contract->invoices()
            ->whereRaw('total > coalesce((select sum(r.amount_collected) from receipts r where r.invoice_id = invoices.id), 0)')
            ->orderBy('invoice_number')
            ->pluck('invoice_number')
            ->all();
    }

    /** @param  array<string, mixed>  $stamp */
    private function approve(FeeContract $contract, array $stamp, User|Client $actor): FeeContract
    {
        $locked = DB::transaction(function () use ($contract, $stamp, $actor) {
            $locked = Locks::fresh($contract);
            $locked->status->assertTransitionTo(
                ContractStatus::Active,
                'لا يمكن تنفيذ هذا الإجراء — العقد لم يعد بانتظار الموافقة',
            );

            $locked->update(array_merge($stamp, [
                'status'      => ContractStatus::Active->value,
                'approved_at' => now(),
            ]));

            AuditEvent::record($locked, 'approved', $actor, ['via' => $stamp['approved_via']]);

            event(new ContractApproved($locked));

            return $locked;
        });

        $contract->setRawAttributes($locked->getAttributes(), true);

        return $locked;
    }

    /** The service-side half of BelongsToClient: a contract's case is the same client's. */
    private function assertCaseBelongsToClient(?string $clientId, ?string $caseId): void
    {
        if ($caseId === null || $caseId === '') {
            return;
        }

        Ownership::assertSameClient($clientId, ['case_id' => LegalCase::find($caseId)]);
    }

    /**
     * Split $total halalas into $count shares: equal, the last absorbing the remainder.
     *
     * @return list<int>
     */
    private function split(int $total, int $count): array
    {
        $base   = intdiv($total, $count);
        $shares = array_fill(0, $count, $base);
        $shares[$count - 1] = $total - $base * ($count - 1);

        return $shares;
    }

    /**
     * Nudge row totals by a halala so each one decomposes exactly into
     * net + round(net × 15%), keeping the sum unchanged. Totals the rounding
     * cannot produce are isolated (at most one in every ~6), so a one-halala
     * move to a neighbour always lands on a reachable value.
     *
     * @param  list<int>  $totals
     * @return list<int>
     */
    private function reachableTotals(array $totals): array
    {
        $last = count($totals) - 1;

        for ($i = 0; $i < $last; $i++) {
            if ($this->netFor($totals[$i]) === null) {
                $totals[$i]--;
                $totals[$i + 1]++;
            }
        }

        if ($last > 0 && $this->netFor($totals[$last]) === null) {
            $delta = $this->netFor($totals[$last - 1] + 1) !== null ? 1 : -1;
            $totals[$last - 1] += $delta;
            $totals[$last]     -= $delta;
        }

        return $totals;
    }

    /** The net (halalas) whose total with VAT is exactly $total, or null when none exists. */
    private function netFor(int $total): ?int
    {
        $guess = intdiv($total * 100 + 57, 115);

        foreach ([$guess, $guess - 1, $guess + 1] as $net) {
            if ($net >= 0 && $net + $this->vatOn($net) === $total) {
                return $net;
            }
        }

        return null;
    }

    /** VAT on a net amount in halalas, rounded half-up to the halala. */
    private function vatOn(int $net): int
    {
        return intdiv($net * self::VAT_PERCENT + 50, 100);
    }

    private function defaultCondition(int $number, int $count): string
    {
        if ($count === 1) {
            return 'دفعة واحدة';
        }

        return match (true) {
            $number === 1      => 'الدفعة الأولى (مقدّم)',
            $number === $count => 'الدفعة الأخيرة',
            default            => "الدفعة رقم {$number}",
        };
    }
}
