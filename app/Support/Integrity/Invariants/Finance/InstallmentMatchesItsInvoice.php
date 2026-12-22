<?php

namespace App\Support\Integrity\Invariants\Finance;

use App\Enums\InstallmentStatus;
use App\Enums\InvoiceStatus;
use App\Models\ContractInstallment;
use App\Support\Integrity\Invariant;
use Illuminate\Support\Collection;

/**
 * An installment's status follows its live invoice: none → pending, paid →
 * paid, anything else → invoiced; and its total is its parts. A cancelled
 * invoice is soft-deleted, so an installment still «invoiced» behind one is
 * exactly the stuck state DATA-02 describes — this rule names it.
 */
final class InstallmentMatchesItsInvoice extends Invariant
{
    public function name(): string
    {
        return 'حالة كل دفعة تتبع فاتورتها الحيّة، وإجماليها = قبل الضريبة + الضريبة';
    }

    public function module(): string
    {
        return 'finance';
    }

    public function violations(): Collection
    {
        $found = collect();

        foreach (ContractInstallment::with('invoice', 'contract:id,contract_number')->lazy() as $installment) {
            $expected = match (true) {
                $installment->invoice === null                        => InstallmentStatus::Pending,
                $installment->invoice->status === InvoiceStatus::Paid => InstallmentStatus::Paid,
                default                                               => InstallmentStatus::Invoiced,
            };

            $subject = ($installment->contract?->contract_number ?? '—')." · الدفعة {$installment->installment_number}";

            if ($installment->status !== $expected) {
                $found->push($this->violation($subject, "حالتها «{$installment->status->value}» والمتوقع «{$expected->value}»"));
            }

            $parts = round((float) $installment->amount_before_tax + (float) $installment->tax_amount, 2);

            if (abs($parts - round((float) $installment->total_amount, 2)) > 0.001) {
                $found->push($this->violation($subject, "الإجمالي {$installment->total_amount} ≠ {$parts}"));
            }
        }

        return $found;
    }
}
