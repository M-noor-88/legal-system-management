<?php

namespace App\Domain\Finance\Services;

use App\Domain\Cases\Services\NumberGenerator;
use App\Enums\ContractStatus;
use App\Enums\InstallmentStatus;
use App\Enums\InvoiceStatus;
use App\Events\Finance\PaymentReceived;
use App\Models\ContractInstallment;
use App\Models\Invoice;
use App\Models\Receipt;
use App\Support\Concurrency\Locks;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class ReceiptService
{
    /** The statuses that still carry a balance a receipt may settle. */
    public const COLLECTABLE = [
        InvoiceStatus::Sent,
        InvoiceStatus::PartiallyPaid,
        InvoiceStatus::Overdue,
    ];

    /**
     * Register a payment receipt against an invoice and cascade the status:
     * receipt → invoice (paid / partially_paid) → installment → contract.
     *
     * The service is authoritative on the balance. The controller's `max:`
     * rule is a hint for the form only — it is computed from a read taken
     * before any lock, so two clerks entering the same payment both passed it
     * and the invoice was collected twice. Here the invoice row is locked and
     * the paid sum re-read on the locked copy, so the second of two concurrent
     * registrations sees the first one's receipt and is refused.
     *
     * @param  array<string, mixed>  $data
     *
     * @throws ValidationException amount_collected / paid_at, in Arabic
     */
    public function register(Invoice $invoice, array $data): Receipt
    {
        $receipt = NumberGenerator::retryOnDuplicate(fn () => DB::transaction(function () use ($invoice, $data) {
            /** @var Invoice $invoice */
            $invoice = Locks::fresh($invoice);

            if (! in_array($invoice->status, self::COLLECTABLE, true)) {
                throw ValidationException::withMessages([
                    'amount_collected' => $invoice->status === InvoiceStatus::Paid
                        ? 'الفاتورة مدفوعة بالكامل'
                        : 'لا يمكن تسجيل سداد على فاتورة بهذه الحالة',
                ]);
            }

            $paid      = round((float) $invoice->receipts()->sum('amount_collected'), 2);
            $remaining = round((float) $invoice->total - $paid, 2);
            $amount    = round((float) $data['amount_collected'], 2);

            if ($remaining <= 0) {
                throw ValidationException::withMessages([
                    'amount_collected' => 'الفاتورة مدفوعة بالكامل',
                ]);
            }

            if ($amount <= 0 || $amount > $remaining) {
                throw ValidationException::withMessages([
                    'amount_collected' => 'المبلغ المحصّل يتجاوز المتبقي على الفاتورة ('
                        .number_format($remaining, 2, '.', '').' ريال).',
                ]);
            }

            $this->assertPaidAt($invoice, $data['paid_at']);

            $receipt = Receipt::create([
                'receipt_number'   => NumberGenerator::nextReceipt($data['paid_at']),
                'invoice_id'       => $invoice->id,
                'client_id'        => $invoice->client_id,
                'created_by'       => $data['created_by'],
                'amount_collected' => $data['amount_collected'],
                'payment_method'   => $data['payment_method'],
                'paid_at'          => $data['paid_at'],
                'reference_number' => $data['reference_number'] ?? null,
                'notes'            => $data['notes'] ?? null,
            ]);

            $this->recalculateInvoiceStatus($invoice);

            return $receipt;
        }));

        event(new PaymentReceived($receipt, $invoice->fresh()));

        return $receipt;
    }

    /**
     * A payment cannot be dated in the future, nor before the invoice it
     * settles was issued — either would put the receipt in the wrong period
     * (and REC numbers follow the payment year).
     */
    private function assertPaidAt(Invoice $invoice, mixed $paidAt): void
    {
        $date = Carbon::parse($paidAt)->startOfDay();

        if ($date->gt(today())) {
            throw ValidationException::withMessages([
                'paid_at' => 'لا يمكن أن يكون تاريخ السداد في المستقبل.',
            ]);
        }

        if ($invoice->issued_at !== null && $date->lt($invoice->issued_at->copy()->startOfDay())) {
            throw ValidationException::withMessages([
                'paid_at' => 'لا يمكن أن يسبق تاريخ السداد تاريخ إصدار الفاتورة ('.$invoice->issued_at->toDateString().').',
            ]);
        }
    }

    /**
     * Re-derive the invoice status from the sum of its receipts, then cascade
     * to the linked installment and contract when the invoice is fully paid.
     */
    private function recalculateInvoiceStatus(Invoice $invoice): void
    {
        $paid  = round((float) $invoice->receipts()->sum('amount_collected'), 2);
        $total = round((float) $invoice->total, 2);

        $newStatus = match (true) {
            $paid >= $total => InvoiceStatus::Paid,
            $paid > 0       => InvoiceStatus::PartiallyPaid,
            default         => $invoice->status,
        };

        if ($newStatus !== $invoice->status) {
            $invoice->update(['status' => $newStatus->value]);
        }

        if ($newStatus === InvoiceStatus::Paid) {
            $this->cascadeToInstallmentAndContract($invoice);
        }
    }

    /**
     * A fully-paid invoice settles its installment; once every installment of
     * the contract is paid, the active contract is marked completed.
     */
    private function cascadeToInstallmentAndContract(Invoice $invoice): void
    {
        if (! $invoice->installment_id) {
            return;
        }

        $installment = ContractInstallment::find($invoice->installment_id);

        if (! $installment) {
            return;
        }

        $contract = $installment->contract;

        // Lock the contract BEFORE settling the installment: two invoices of the
        // same contract paid at once would otherwise each see the other's
        // installment still unpaid, and the contract would never complete.
        $contract = $contract ? Locks::fresh($contract) : null;

        $installment->update(['status' => InstallmentStatus::Paid->value]);

        if (! $contract || $contract->status !== ContractStatus::Active) {
            return;
        }

        $hasUnpaid = $contract->installments()
            ->where('status', '!=', InstallmentStatus::Paid->value)
            ->exists();

        if (! $hasUnpaid) {
            $contract->update(['status' => ContractStatus::Completed->value]);
        }
    }
}
