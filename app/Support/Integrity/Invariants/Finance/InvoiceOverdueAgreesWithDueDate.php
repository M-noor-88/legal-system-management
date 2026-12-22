<?php

namespace App\Support\Integrity\Invariants\Finance;

use App\Enums\InvoiceStatus;
use App\Models\Invoice;
use App\Support\Integrity\Invariant;
use Illuminate\Support\Collection;

/**
 * An unpaid invoice past its due date reads «متأخرة», and only such an invoice
 * does — what `invoices:mark-overdue` (09:00) establishes. A warning: between
 * midnight and the sweep it is late, not wrong.
 */
final class InvoiceOverdueAgreesWithDueDate extends Invariant
{
    public function name(): string
    {
        return 'حالة «متأخرة» للفواتير تطابق تاريخ الاستحقاق (بعد الكنس الليلي)';
    }

    public function module(): string
    {
        return 'finance';
    }

    public function severity(): string
    {
        return self::WARNING;
    }

    public function violations(): Collection
    {
        $found = collect();
        $today = today();

        foreach (Invoice::with('receipts')->where('status', '!=', InvoiceStatus::Paid->value)->lazy() as $invoice) {
            $pastDue   = $invoice->due_at->lt($today);
            $isOverdue = $invoice->status === InvoiceStatus::Overdue;

            if ($pastDue && ! $isOverdue) {
                $found->push($this->violation($invoice->invoice_number, "فات استحقاقها {$invoice->due_at->toDateString()} وحالتها «{$invoice->status->label()}»"));
            } elseif (! $pastDue && $isOverdue) {
                $found->push($this->violation($invoice->invoice_number, "«متأخرة» واستحقاقها {$invoice->due_at->toDateString()} لم يأتِ"));
            }
        }

        return $found;
    }
}
