<?php

namespace App\Support\Integrity\Invariants\Finance;

use App\Models\ContractInstallment;
use App\Models\Invoice;
use App\Support\Integrity\Invariant;
use Illuminate\Support\Collection;

/**
 * At most one LIVE invoice per installment. Two would bill the client twice
 * for one instalment of the fee. InvoiceService::issue() locks the installment
 * and the partial unique index `invoices_one_live_per_installment_idx` refuses
 * the second row — this rule reports a database where either was bypassed
 * (rows written around the model, an index dropped by hand).
 */
final class LiveInvoicePerInstallmentIsUnique extends Invariant
{
    public function name(): string
    {
        return 'لا تصدر لدفعة العقد أكثر من فاتورة حيّة واحدة';
    }

    public function module(): string
    {
        return 'finance';
    }

    public function violations(): Collection
    {
        // Invoice's SoftDeletes scope keeps cancelled invoices out of the count.
        $duplicated = Invoice::query()
            ->whereNotNull('installment_id')
            ->groupBy('installment_id')
            ->havingRaw('count(*) > 1')
            ->selectRaw('installment_id, count(*) as live, string_agg(invoice_number, \'، \' order by invoice_number) as numbers')
            ->get();

        if ($duplicated->isEmpty()) {
            return collect();
        }

        $installments = ContractInstallment::with('contract:id,contract_number')
            ->whereIn('id', $duplicated->pluck('installment_id'))
            ->get()
            ->keyBy('id');

        return $duplicated->map(function ($row) use ($installments) {
            $installment = $installments->get($row->installment_id);
            $subject     = ($installment?->contract?->contract_number ?? '—').' · الدفعة '.($installment?->installment_number ?? '—');

            return $this->violation($subject, "{$row->live} فواتير حيّة: {$row->numbers}");
        })->values();
    }
}
