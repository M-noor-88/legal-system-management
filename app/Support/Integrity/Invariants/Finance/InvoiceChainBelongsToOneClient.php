<?php

namespace App\Support\Integrity\Invariants\Finance;

use App\Models\Invoice;
use App\Support\Integrity\Invariant;
use Illuminate\Support\Collection;

/**
 * An invoice, the contract it bills and the installment it settles are ONE
 * client's (roadmap §2, principle 7):
 *
 *   invoice.client_id = contract.client_id = installment.contract.client_id
 *   and an installment's contract is the invoice's contract.
 *
 * `exists:` alone once let an invoice name another client's contract (SEC-14);
 * the form now checks BelongsToClient and InvoiceService derives the contract
 * from the installment. This reports what was written before, or around, them.
 */
final class InvoiceChainBelongsToOneClient extends Invariant
{
    public function name(): string
    {
        return 'الفاتورة وعقدها ودفعتها لعميل واحد';
    }

    public function module(): string
    {
        return 'finance';
    }

    public function violations(): Collection
    {
        $found = collect();

        $invoices = Invoice::query()
            ->where(fn ($q) => $q->whereNotNull('contract_id')->orWhereNotNull('installment_id'))
            ->with(['contract:id,client_id,contract_number', 'installment:id,contract_id,installment_number', 'installment.contract:id,client_id'])
            ->lazy();

        foreach ($invoices as $invoice) {
            $contract    = $invoice->contract;
            $installment = $invoice->installment;

            if ($contract && $contract->client_id !== $invoice->client_id) {
                $found->push($this->violation($invoice->invoice_number, "العقد {$contract->contract_number} لعميل آخر"));
            }

            if ($installment) {
                if ($installment->contract_id !== $invoice->contract_id) {
                    $found->push($this->violation($invoice->invoice_number, 'الدفعة لا تتبع عقد الفاتورة'));
                }

                if ($installment->contract && $installment->contract->client_id !== $invoice->client_id) {
                    $found->push($this->violation($invoice->invoice_number, 'عقد الدفعة لعميل آخر'));
                }
            }
        }

        return $found;
    }
}
