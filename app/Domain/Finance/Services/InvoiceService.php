<?php

namespace App\Domain\Finance\Services;

use App\Domain\Cases\Services\NumberGenerator;
use App\Enums\ContractStatus;
use App\Enums\InstallmentStatus;
use App\Enums\InvoiceStatus;
use App\Events\Finance\InvoiceIssued;
use App\Models\ContractInstallment;
use App\Models\FeeContract;
use App\Models\Invoice;
use App\Models\OfficeSetting;
use App\Models\User;
use App\Support\Audit\AuditEvent;
use App\Support\Concurrency\Locks;
use App\Support\Integrity\Ownership;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Mpdf\Mpdf;
use Mpdf\Output\Destination;

class InvoiceService
{
    /** Saudi VAT rate (ZATCA) — single source of truth lives on FeeContractService. */
    public const VAT_RATE = FeeContractService::VAT_RATE;

    public function __construct(private ZatcaService $zatca) {}

    /**
     * Issue a tax invoice with its line items.
     *
     * Computes subtotal/VAT/total from the items, assigns the next sequential
     * `INV-…` number, and — when the invoice settles a contract installment —
     * flips that installment to `invoiced`. The whole write is transactional.
     *
     * @param  array<string, mixed>  $data
     */
    public function issue(array $data): Invoice
    {
        $invoice = NumberGenerator::retryOnDuplicate(fn () => DB::transaction(function () use ($data) {
            $data  = $this->resolveBillingChain($data);
            $items = $data['items'];

            $subtotal = round(array_reduce(
                $items,
                fn (float $carry, array $item) => $carry + round((float) $item['quantity'] * (float) $item['unit_price'], 2),
                0.0,
            ), 2);

            $tax   = round($subtotal * self::VAT_RATE, 2);
            $total = round($subtotal + $tax, 2);

            $invoice = Invoice::create([
                'invoice_number' => NumberGenerator::nextInvoice($data['issued_at']),
                'client_id'      => $data['client_id'],
                'contract_id'    => $data['contract_id'] ?? null,
                'installment_id' => $data['installment_id'] ?? null,
                'issued_at'      => $data['issued_at'],
                'due_at'         => $data['due_at'],
                'subtotal'       => $subtotal,
                'tax_amount'     => $tax,
                'total'          => $total,
                'status'         => InvoiceStatus::Sent->value,
                'notes'          => $data['notes'] ?? null,
            ]);

            foreach (array_values($items) as $index => $item) {
                $invoice->items()->create([
                    'description' => $item['description'],
                    'quantity'    => $item['quantity'],
                    'unit_price'  => $item['unit_price'],
                    'total'       => round((float) $item['quantity'] * (float) $item['unit_price'], 2),
                    'sort_order'  => $index + 1,
                ]);
            }

            if ($data['installment'] instanceof ContractInstallment) {
                $data['installment']->update(['status' => InstallmentStatus::Invoiced->value]);
            }

            return $invoice->load('items');
        }));

        event(new InvoiceIssued($invoice));

        return $invoice;
    }

    /**
     * Establish — under locks — which contract and installment the invoice
     * bills, and that the whole chain is the invoice's client.
     *
     *  - an installment is LOCKED and re-checked on the locked copy: still
     *    pending (the controller's check ran seconds earlier, without a lock —
     *    two clerks could both pass it and bill one installment twice), its
     *    contract active, its contract the invoice client's;
     *  - the contract is DERIVED from the installment; a posted contract_id
     *    that disagrees is refused rather than stored beside it;
     *  - a contract given without an installment must be the client's and active.
     *
     * The partial unique index `invoices_one_live_per_installment_idx` is the
     * last guard behind the lock.
     *
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>  $data with contract_id resolved and `installment` set (model or null)
     */
    private function resolveBillingChain(array $data): array
    {
        $clientId      = (string) $data['client_id'];
        $installmentId = $data['installment_id'] ?? null;
        $contractId    = $data['contract_id'] ?? null;
        $installment   = null;
        $contract      = null;

        if (! empty($installmentId)) {
            $installment = ContractInstallment::query()->whereKey($installmentId)->lockForUpdate()->first();

            if (! $installment) {
                throw ValidationException::withMessages(['installment_id' => 'الدفعة المختارة غير موجودة']);
            }

            if (! empty($contractId) && $installment->contract_id !== $contractId) {
                throw ValidationException::withMessages(['installment_id' => 'الدفعة المختارة لا تتبع هذا العقد']);
            }

            if ($installment->status !== InstallmentStatus::Pending) {
                throw ValidationException::withMessages(['installment_id' => 'صدرت فاتورة لهذه الدفعة مسبقاً']);
            }

            $contract = FeeContract::query()->whereKey($installment->contract_id)->first();
        } elseif (! empty($contractId)) {
            $contract = FeeContract::query()->whereKey($contractId)->first();

            if (! $contract) {
                throw ValidationException::withMessages(['contract_id' => 'العقد المختار غير موجود']);
            }
        }

        if ($contract !== null) {
            Ownership::assertSameClient($clientId, ['contract_id' => $contract]);

            if ($contract->status !== ContractStatus::Active) {
                throw ValidationException::withMessages([
                    $installment ? 'installment_id' : 'contract_id' => 'لا تصدر فاتورة على عقد غير ساري',
                ]);
            }
        }

        $data['contract_id']    = $contract?->id;
        $data['installment_id'] = $installment?->id;
        $data['installment']    = $installment;

        return $data;
    }

    /**
     * Cancel an invoice — soft delete only. ZATCA prohibits hard deletion.
     *
     * The invoice is locked and the «no receipt» rule re-checked on the locked
     * row (a receipt registered a second earlier would otherwise be stranded on
     * a cancelled invoice), and the installment it billed goes back to
     * `pending` — otherwise it stays «invoiced» behind a deleted invoice and can
     * never be billed again (InstallmentMatchesItsInvoice names that state).
     *
     * Refuses with 422 when a payment has been recorded against it.
     */
    public function cancel(Invoice $invoice, ?User $actor = null): void
    {
        DB::transaction(function () use ($invoice, $actor) {
            /** @var Invoice $locked */
            $locked = Locks::fresh($invoice);

            abort_if($locked->receipts()->exists(), 422, 'لا يمكن إلغاء فاتورة سُجِّل عليها سداد');

            $locked->delete();

            if ($locked->installment_id) {
                ContractInstallment::query()
                    ->whereKey($locked->installment_id)
                    ->lockForUpdate()
                    ->first()
                    ?->update(['status' => InstallmentStatus::Pending->value]);
            }

            AuditEvent::record($locked, 'cancelled', $actor, [
                'invoice_number' => $locked->invoice_number,
                'installment_id' => $locked->installment_id,
            ]);
        });

        $invoice->refresh();
    }

    /**
     * Render the ZATCA-compliant invoice PDF (with QR) as raw PDF bytes.
     *
     * Uses mPDF rather than dompdf: dompdf cannot perform Arabic complex-text
     * layout — it renders the script as isolated, un-joined glyphs in reversed
     * (LTR) order. mPDF shapes connected Arabic and applies RTL bidi natively,
     * so the invoice reads correctly.
     */
    public function generatePdf(Invoice $invoice): string
    {
        $invoice->loadMissing('items', 'client', 'contract', 'receipts');

        $office = OfficeSetting::current();
        $qr     = $this->zatca->qrDataUri($invoice);

        $html = view('pdf.invoice', [
            'invoice' => $invoice,
            'office'  => $office,
            'qr'      => $qr,
        ])->render();

        $tempDir = storage_path('app/mpdf');
        if (! is_dir($tempDir)) {
            @mkdir($tempDir, 0775, true);
        }

        $mpdf = new Mpdf([
            'mode'             => 'utf-8',
            'format'           => 'A4',
            'margin_left'      => 12,
            'margin_right'     => 12,
            'margin_top'       => 14,
            'margin_bottom'    => 14,
            'tempDir'          => $tempDir,
            'autoScriptToLang' => true,
            'autoLangToFont'   => true,
        ]);
        $mpdf->SetDirectionality('rtl');
        $mpdf->WriteHTML($html);

        return $mpdf->Output('', Destination::STRING_RETURN);
    }

    /**
     * Stream the invoice PDF inline (browser-viewable) named after the invoice.
     */
    public function streamPdf(Invoice $invoice): Response
    {
        return response($this->generatePdf($invoice), 200, [
            'Content-Type'        => 'application/pdf',
            'Content-Disposition' => 'inline; filename="'.$invoice->invoice_number.'.pdf"',
        ]);
    }
}
