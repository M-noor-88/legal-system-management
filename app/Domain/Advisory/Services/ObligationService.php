<?php

namespace App\Domain\Advisory\Services;

use App\Enums\ObligationStatus;
use App\Models\AdvisoryContract;
use App\Models\Obligation;
use App\Support\Concurrency\Locks;
use App\Support\Integrity\Ownership;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Business logic for company obligations (D-13).
 *
 * The only genuinely interesting operation is complete(): closing a recurring
 * obligation has to open the next one, or the office is back to depending on
 * somebody's memory for a licence that renews once a year.
 */
class ObligationService
{
    /**
     * Register an obligation.
     *
     * A back-dated one is stored `overdue` immediately rather than `open`. The
     * daily sweep would fix it, but not until 00:10 tomorrow — and an obligation
     * that reads «مفتوح» in the same breath as a date three weeks gone is a
     * screen nobody trusts afterwards.
     *
     * @param  array<string,mixed>  $data  already validated by the caller
     */
    public function create(array $data): Obligation
    {
        $this->assertContractIsTheClients(
            isset($data['client_id']) ? (string) $data['client_id'] : null,
            $data['advisory_contract_id'] ?? null,
        );

        $data['status'] = $this->statusFor($data['due_date'] ?? null);

        return Obligation::create($data);
    }

    /**
     * Apply an edit. Moving the due date drops the reminder stamp for the same
     * reason it does on a contract: the stamp described the old date, and a
     * deadline pushed forward would otherwise never be chased again.
     *
     * @param  array<string,mixed>  $data
     */
    public function update(Obligation $obligation, array $data): Obligation
    {
        // Checked against the client the obligation WILL have, and the contract
        // it will hang off — either half of the pair may be what changed.
        $this->assertContractIsTheClients(
            (string) ($data['client_id'] ?? $obligation->client_id),
            array_key_exists('advisory_contract_id', $data) ? $data['advisory_contract_id'] : $obligation->advisory_contract_id,
        );

        $obligation->fill($data);

        if ($obligation->isDirty('due_date')) {
            $obligation->reminder_sent_at = null;

            // Keep the stored status honest with the new date — the same reason
            // create() does it, and it also un-flags an obligation that was
            // overdue until somebody agreed an extension.
            if ($obligation->status->isLive()) {
                $obligation->status = $this->statusFor($obligation->due_date);
            }
        }

        $obligation->save();

        return $obligation;
    }

    /**
     * ⭐ ق-4 — close an obligation and, when it recurs, open its next cycle.
     *
     * Two guards, both necessary:
     *
     * The row is re-read `lockForUpdate` inside the transaction. Two rapid
     * clicks send two POSTs, and without the lock both can read `completed_at`
     * as null and both generate a cycle — the office ends up with two identical
     * deadlines and, later, two reminders. The check alone is a race; the lock
     * is what makes it impossible rather than unlikely.
     *
     * And the next due date is computed from the CURRENT due date, never from
     * today. A licence due 2026-03-01 that was closed late on 2026-03-15 must
     * come back on 2027-03-01. Advancing from the closing date instead drifts
     * the schedule by however late each cycle ran, and after a few years the
     * licence expires before its own reminder.
     */
    public function complete(Obligation $obligation): Obligation
    {
        return DB::transaction(function () use ($obligation) {
            /** @var Obligation $fresh */
            $fresh = Obligation::whereKey($obligation->getKey())->lockForUpdate()->firstOrFail();

            abort_if(
                $fresh->completed_at !== null || $fresh->status === ObligationStatus::Done,
                422,
                'هذا الالتزام مغلق أصلاً',
            );

            abort_if(
                $fresh->status === ObligationStatus::Cancelled,
                422,
                'لا يمكن إغلاق التزام ملغى',
            );

            $fresh->update([
                'status'       => ObligationStatus::Done->value,
                'completed_at' => now(),
            ]);

            $this->openNextCycle($fresh);

            return $fresh;
        });
    }

    /**
     * Same three moves as complete(): transaction, lock, re-check on the locked
     * copy — a cancel racing a close must not overwrite «منجز» with «ملغى».
     */
    public function cancel(Obligation $obligation): Obligation
    {
        $saved = DB::transaction(function () use ($obligation) {
            /** @var Obligation $fresh */
            $fresh = Locks::fresh($obligation);

            abort_if(
                ! $fresh->status->isLive(),
                422,
                'لا يمكن إلغاء التزام في حالة '.$fresh->status->label(),
            );

            $fresh->update(['status' => ObligationStatus::Cancelled->value]);

            return $fresh;
        });

        $obligation->setRawAttributes($saved->getAttributes(), true);

        return $saved;
    }

    /** Principle 7, service half: the contract (if any) is the same company's. */
    private function assertContractIsTheClients(?string $clientId, mixed $contractId): void
    {
        if (blank($contractId)) {
            return;
        }

        $contract = AdvisoryContract::query()->find($contractId);

        if ($contract === null) {
            throw ValidationException::withMessages([
                'advisory_contract_id' => 'العقد المختار غير موجود.',
            ]);
        }

        Ownership::assertSameClient($clientId, ['advisory_contract_id' => $contract]);
    }

    /**
     * The next occurrence, or null when this obligation does not repeat or has
     * run past its horizon.
     *
     * `addMonthsNoOverflow` rather than a plain interval: PHP's date arithmetic
     * overflows short months, so a monthly obligation due on the 31st would land
     * on 3 March instead of 28 February and never sit on a month end again.
     */
    public function nextCycle(Obligation $obligation): ?Obligation
    {
        $months = $obligation->recurrence->months();

        if ($months === null || $obligation->due_date === null) {
            return null;
        }

        $next = $obligation->due_date->copy()->addMonthsNoOverflow($months);

        if ($obligation->recurrence_until !== null && $next->gt($obligation->recurrence_until)) {
            return null;
        }

        return new Obligation([
            'client_id'            => $obligation->client_id,
            'advisory_contract_id' => $obligation->advisory_contract_id,
            'responsible_user_id'  => $obligation->responsible_user_id,
            'title'                => $obligation->title,
            'type'                 => $obligation->type,
            'due_date'             => $next->toDateString(),
            'status'               => ObligationStatus::Open->value,
            'reminder_days'        => $obligation->reminder_days,
            // Reset, all three: the new cycle has been neither chased nor closed.
            'reminder_sent_at'     => null,
            'recurrence'           => $obligation->recurrence->value,
            'recurrence_until'     => $obligation->recurrence_until?->toDateString(),
            'completed_at'         => null,
            'notes'                => $obligation->notes,
        ]);
    }

    private function openNextCycle(Obligation $obligation): void
    {
        $next = $this->nextCycle($obligation);

        $next?->save();
    }

    /** Open, or already overdue when the date has gone by. */
    private function statusFor(mixed $dueDate): string
    {
        if (blank($dueDate)) {
            return ObligationStatus::Open->value;
        }

        $due = $dueDate instanceof \DateTimeInterface
            ? \Illuminate\Support\Carbon::instance($dueDate)
            : \Illuminate\Support\Carbon::parse((string) $dueDate);

        return $due->startOfDay()->lt(today())
            ? ObligationStatus::Overdue->value
            : ObligationStatus::Open->value;
    }
}
