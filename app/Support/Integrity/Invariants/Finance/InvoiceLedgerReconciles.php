<?php

namespace App\Support\Integrity\Invariants\Finance;

use App\Domain\Finance\Services\InvoiceService;
use App\Models\Invoice;
use App\Support\Integrity\Invariant;
use Illuminate\Support\Collection;

/** Every invoice adds up to the halala, and is never paid beyond its total. */
final class InvoiceLedgerReconciles extends Invariant
{
    public function name(): string
    {
        return 'دفتر كل فاتورة متطابق حتى الهللة، ولا دفع يتجاوز إجماليها';
    }

    public function module(): string
    {
        return 'finance';
    }

    public function violations(): Collection
    {
        $found = collect();

        foreach (Invoice::with('items', 'receipts')->lazy() as $invoice) {
            $items    = round($invoice->items->sum(fn ($i) => (float) $i->total), 2);
            $subtotal = round((float) $invoice->subtotal, 2);
            $tax      = round((float) $invoice->tax_amount, 2);
            $total    = round((float) $invoice->total, 2);
            $paid     = round((float) $invoice->receipts->sum('amount_collected'), 2);

            $problems = array_filter([
                abs($items - $subtotal) > 0.001                                     ? "مجموع البنود {$items} ≠ قبل الضريبة {$subtotal}" : null,
                abs(round($subtotal * InvoiceService::VAT_RATE, 2) - $tax) > 0.001  ? "الضريبة {$tax} لا تساوي النسبة من {$subtotal}" : null,
                abs(round($subtotal + $tax, 2) - $total) > 0.001                    ? "الإجمالي {$total} ≠ قبل الضريبة + الضريبة" : null,
                $paid - $total > 0.001                                              ? "المدفوع {$paid} يتجاوز الإجمالي {$total}" : null,
            ]);

            if ($problems !== []) {
                $found->push($this->violation($invoice->invoice_number, implode(' · ', $problems)));
            }
        }

        return $found;
    }
}
