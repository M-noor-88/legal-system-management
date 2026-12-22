<?php

namespace App\Http\Controllers\Portal;

use App\Domain\Finance\Services\InvoiceService;
use App\Enums\InvoiceStatus;
use App\Http\Controllers\Controller;
use App\Http\Controllers\DocumentController;
use App\Models\Invoice;
use App\Models\OfficeSetting;
use App\Models\PaymentProof;
use App\Models\Receipt;
use App\Models\User;
use App\Notifications\PaymentProofUploadedNotification;
use App\Support\Portal\PortalShapes;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\Response as HttpResponse;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Throwable;

class PortalInvoiceController extends Controller
{
    public function __construct(private InvoiceService $service) {}

    private const PER_PAGE = 20;

    /** The statuses that still owe money — the same three the dashboard sums. */
    private const UNPAID = [InvoiceStatus::Sent, InvoiceStatus::PartiallyPaid, InvoiceStatus::Overdue];

    public function index(): Response
    {
        $client = Auth::guard('client')->user();

        $invoices = $client->invoices()
            ->select(['id', 'client_id', 'invoice_number', 'issued_at', 'due_at', 'total', 'status', 'created_at'])
            ->withSum('receipts as paid_total', 'amount_collected')
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->paginate(self::PER_PAGE)
            ->withQueryString()
            ->through(fn (Invoice $inv) => [
                'id'             => $inv->id,
                'invoice_number' => $inv->invoice_number,
                'issued_at'      => $inv->issued_at?->toDateString(),
                'due_at'         => $inv->due_at?->toDateString(),
                'total'          => $inv->total,
                'paid_total'     => $inv->paid_total,
                'status'         => $inv->status->value,
            ]);

        // Across ALL the client's invoices, not the page on screen — a total
        // computed from one page of twenty would understate what is owed.
        $outstanding = $client->invoices()
            ->select(['id', 'client_id', 'total'])
            ->whereIn('status', array_map(fn (InvoiceStatus $s) => $s->value, self::UNPAID))
            ->withSum('receipts as paid_total', 'amount_collected')
            ->get()
            ->sum(fn (Invoice $inv) => max(0, round((float) $inv->total - (float) $inv->paid_total, 2)));

        return Inertia::render('Portal/Invoices/Index', [
            'invoices'    => $invoices,
            'outstanding' => round((float) $outstanding, 2),
        ]);
    }

    public function show(Invoice $invoice): Response
    {
        $this->ensureOwner($invoice);

        $shapes = new PortalShapes;

        $invoice->load([
            'items',
            'contract:id,contract_number',
            // A receipt's internal notes, bank reference and author are never
            // read on this route (PortalShapes::RECEIPT_COLUMNS).
            'receipts' => fn ($q) => $q->select(PortalShapes::RECEIPT_COLUMNS)->orderByDesc('paid_at'),
            'paymentProofs' => fn ($q) => $q->latest(),
        ]);

        return Inertia::render('Portal/Invoices/Show', [
            'invoice' => [
                'id'             => $invoice->id,
                'invoice_number' => $invoice->invoice_number,
                'issued_at'      => $invoice->issued_at?->toDateString(),
                'due_at'         => $invoice->due_at?->toDateString(),
                'subtotal'       => $invoice->subtotal,
                'tax_amount'     => $invoice->tax_amount,
                'total'          => $invoice->total,
                'status'         => $invoice->status->value,
                // Printed on the invoice PDF the client already downloads.
                'notes'          => $invoice->notes,
                'contract'       => $invoice->contract
                    ? ['id' => $invoice->contract->id, 'contract_number' => $invoice->contract->contract_number]
                    : null,
                'items'          => $invoice->items->map(fn ($item) => [
                    'id'          => $item->id,
                    'description' => $item->description,
                    'quantity'    => $item->quantity,
                    'unit_price'  => $item->unit_price,
                    'total'       => $item->total,
                ])->values()->all(),
                'receipts'       => $invoice->receipts->map(fn (Receipt $r) => $shapes->receiptRow($r))->values()->all(),
            ],
            'office'  => $this->bankDetails(),
            'proofs'  => $invoice->paymentProofs->map($this->proofPayload(...))->all(),
        ]);
    }

    /**
     * Client uploads a proof of payment (bank-transfer receipt / screenshot)
     * against their invoice. The office is notified to review and register it.
     */
    public function storeProof(Request $request, Invoice $invoice): RedirectResponse
    {
        $this->ensureOwner($invoice);

        $data = $request->validate([
            'file' => ['required', 'file', 'max:10240', 'mimes:pdf,jpg,jpeg,png,webp'],
            'note' => ['nullable', 'string', 'max:500'],
        ]);

        $file = $request->file('file');
        $path = $file->store("payment-proofs/{$invoice->id}", 'secure');

        abort_if($path === false, 500, 'تعذّر حفظ الملف، حاول مرة أخرى.');

        // The file is on disk before its row exists. Should the insert fail,
        // remove the file again — otherwise it is an orphan nobody can list,
        // download or delete.
        try {
            $invoice->paymentProofs()->create([
                'client_id'     => Auth::guard('client')->id(),
                'file_path'     => $path,
                // No `/`, `\` or control characters: the name becomes a
                // Content-Disposition header on download.
                'original_name' => DocumentController::cleanName($file->getClientOriginalName())
                    ?: 'proof.'.$file->getClientOriginalExtension(),
                'file_type'     => $file->getClientOriginalExtension(),
                'file_size'     => $file->getSize(),
                'note'          => $data['note'] ?? null,
            ]);
        } catch (Throwable $e) {
            Storage::disk('secure')->delete($path);

            throw $e;
        }

        Notification::send(User::financeStaff()->get(), new PaymentProofUploadedNotification($invoice));

        return back()->with('success', 'تم رفع إثبات الدفع بنجاح — سيقوم المكتب بمراجعته');
    }

    /** Download a proof — only the invoice's own client may fetch it. */
    public function downloadProof(Invoice $invoice, PaymentProof $proof): StreamedResponse
    {
        $this->ensureOwner($invoice);
        abort_unless($proof->invoice_id === $invoice->id, 404);
        abort_unless(Storage::disk('secure')->exists($proof->file_path), 404);

        return Storage::disk('secure')->download($proof->file_path, $proof->original_name);
    }

    /** Shape a proof for the frontend (never expose the raw storage path). */
    private function proofPayload(PaymentProof $proof): array
    {
        return [
            'id'            => $proof->id,
            'original_name' => $proof->original_name,
            'file_type'     => $proof->file_type,
            'file_size'     => $proof->file_size,
            'note'          => $proof->note,
            'created_at'    => $proof->created_at?->toISOString(),
        ];
    }

    public function pdf(Invoice $invoice): HttpResponse
    {
        $this->ensureOwner($invoice);

        return $this->service->streamPdf($invoice);
    }

    /** Bank-transfer details for the portal "how to pay" card (Gap #2). */
    private function bankDetails(): ?array
    {
        $office = OfficeSetting::current();

        if (! $office) {
            return null;
        }

        return [
            'office_name' => $office->office_name,
            'tax_number'  => $office->tax_number,
            'bank_name'   => $office->bank_name,
            'bank_iban'   => $office->bank_iban,
        ];
    }

    private function ensureOwner(Invoice $invoice): void
    {
        abort_unless($invoice->client_id === Auth::guard('client')->id(), 404);
    }
}
