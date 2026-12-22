<?php

namespace App\Support\Integrity\Invariants\Finance;

use App\Enums\InvoiceStatus;
use App\Models\Invoice;
use App\Support\Integrity\Invariant;
use Illuminate\Support\Collection;

/**
 * «مدفوعة» ⇔ the receipts cover the total. The "paid" half of the status is a
 * fact about money, not about the calendar, so it must hold at every moment.
 */
final class InvoicePaidStatusMatchesReceipts extends Invariant
{
    public function name(): string
    {
        return 'الفاتورة «مدفوعة» إذا وفقط إذا غطّت السندات إجماليها';
    }

    public function module(): string
    {
        return 'finance';
    }

    public function violations(): Collection
    {
        $found = collect();

        foreach (Invoice::with('receipts')->lazy() as $invoice) {
            $paid    = round((float) $invoice->receipts->sum('amount_collected'), 2);
            $covered = $paid >= round((float) $invoice->total, 2);
            $isPaid  = $invoice->status === InvoiceStatus::Paid;

            if ($covered !== $isPaid) {
                $found->push($this->violation(
                    $invoice->invoice_number,
                    $isPaid ? "معلّمة مدفوعة والمحصّل {$paid} فقط" : "المحصّل {$paid} يغطيها وحالتها «{$invoice->status->label()}»",
                ));
            } elseif (! $isPaid && $paid > 0 && $invoice->status === InvoiceStatus::Sent) {
                $found->push($this->violation($invoice->invoice_number, "عليها سندات بـ{$paid} وحالتها ما زالت «مُصدرة»"));
            }
        }

        return $found;
    }
}
