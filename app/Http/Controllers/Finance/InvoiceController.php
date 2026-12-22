<?php

namespace App\Http\Controllers\Finance;

use App\Support\Database\Search;
use App\Support\Http\ListFilters;
use App\Domain\Finance\Services\InvoiceService;
use App\Enums\ContractStatus;
use App\Enums\InstallmentStatus;
use App\Enums\InvoiceStatus;
use App\Http\Controllers\Controller;
use App\Models\Client;
use App\Models\FeeContract;
use App\Models\Invoice;
use App\Models\PaymentProof;
use App\Rules\BelongsToClient;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\Response as HttpResponse;

class InvoiceController extends Controller
{
    public function __construct(private InvoiceService $service) {}

    public function index(Request $request): Response
    {
        $this->authorize('viewAny', Invoice::class);

        $invoices = Invoice::query()
            ->visibleTo($request->user())
            ->with(['client:id,name,type'])
            ->withSum('receipts as paid_total', 'amount_collected')
            // One grouped condition (DATA-08): ungrouped, the OR dropped the
            // status filter. A company is found by its trade name too.
            ->when(ListFilters::text($request->query('search')), fn ($q, $s) => $q->where(fn ($w) => $w
                ->where('invoice_number', 'ilike', Search::contains($s))
                ->orWhereHas('client', fn ($c) => Search::any($c, ['name', 'company_name'], $s))
            ))
            ->when(ListFilters::text($request->query('status'), 30), fn ($q, $status) => $q->where('status', $status))
            ->orderByDesc('created_at')
            ->paginate(15)
            ->withQueryString();

        return Inertia::render('Finance/Invoices/Index', [
            'invoices' => $invoices,
            'filters'  => $request->only('search', 'status'),
            'statuses' => InvoiceStatus::options(),
        ]);
    }

    public function create(Request $request): Response
    {
        $this->authorize('create', Invoice::class);

        // The form no longer ships every client and every active contract: the
        // client is picked through the server-searched Combobox (/options/clients),
        // and only THAT client's active contracts are loaded — from `?client_id=`
        // (the client file's «إصدار فاتورة», or a partial reload after picking),
        // or derived from `?contract_id=` (the contract page's «إصدار فاتورة»).
        $contractId = ListFilters::uuid($request->query('contract_id'));
        $clientId   = ListFilters::uuid($request->query('client_id'))
            ?? ($contractId ? FeeContract::whereKey($contractId)->value('client_id') : null);

        $client = $clientId ? Client::select('id', 'name', 'type')->find($clientId) : null;

        // Active contracts of that client that still have un-invoiced installments to bill.
        $contracts = $client
            ? FeeContract::where('status', ContractStatus::Active->value)
                ->where('client_id', $client->id)
                ->with(['installments' => fn ($q) => $q
                    ->where('status', InstallmentStatus::Pending->value)
                    ->orderBy('installment_number')])
                ->select('id', 'contract_number', 'client_id')
                ->orderBy('contract_number')
                ->get()
            : collect();

        return Inertia::render('Finance/Invoices/Create', [
            'client'    => $client,
            'contracts' => $contracts,
            'prefill'   => [
                'client_id'      => $client?->id,
                'contract_id'    => $contractId,
                'installment_id' => ListFilters::uuid($request->query('installment_id')),
            ],
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $this->authorize('create', Invoice::class);

        $clientId = is_string($request->input('client_id')) ? $request->input('client_id') : null;

        $data = $request->validate([
            'client_id'           => ['required', 'uuid', 'exists:clients,id'],
            // The contract must be THIS client's (SEC-14); InvoiceService re-checks
            // it, its status, and the installment's chain under a lock.
            'contract_id'         => ['nullable', 'uuid', new BelongsToClient('fee_contracts', $clientId)],
            'installment_id'      => ['nullable', 'uuid', 'exists:contract_installments,id'],
            'issued_at'           => ['required', 'date'],
            'due_at'              => ['required', 'date', 'after_or_equal:issued_at'],
            'items'               => ['required', 'array', 'min:1'],
            'items.*.description' => ['required', 'string', 'max:300'],
            'items.*.quantity'    => ['required', 'numeric', 'min:0.01', 'max:99999.99'],
            'items.*.unit_price'  => ['required', 'numeric', 'min:0', 'max:99999999.99'],
            'notes'               => ['nullable', 'string', 'max:2000'],
        ]);

        $invoice = $this->service->issue($data);

        return redirect()->route('finance.invoices.show', $invoice)
            ->with('success', "تم إصدار الفاتورة {$invoice->invoice_number} بنجاح");
    }

    public function show(Request $request, Invoice $invoice): Response
    {
        $this->authorize('view', $invoice);

        $invoice->load([
            'client',
            'items',
            'contract:id,contract_number',
            'receipts' => fn ($q) => $q->with('recorder:id,name')->orderByDesc('paid_at'),
            'paymentProofs' => fn ($q) => $q->latest(),
        ]);

        $user = $request->user();

        return Inertia::render('Finance/Invoices/Show', [
            'invoice'        => $invoice,
            'proofs'         => $invoice->paymentProofs->map(fn ($p) => [
                'id'            => $p->id,
                'original_name' => $p->original_name,
                'file_type'     => $p->file_type,
                'file_size'     => $p->file_size,
                'note'          => $p->note,
                'created_at'    => $p->created_at?->toISOString(),
            ])->all(),
            'can'            => [
                'registerReceipt' => $user->can('registerReceipt', $invoice),
                'cancel'          => $user->can('cancel', $invoice),
            ],
        ]);
    }

    /** Download a client-uploaded payment proof (gated by invoice view). */
    public function downloadProof(Invoice $invoice, PaymentProof $proof): HttpResponse
    {
        $this->authorize('view', $invoice);
        abort_unless($proof->invoice_id === $invoice->id, 404);
        abort_unless(Storage::disk('secure')->exists($proof->file_path), 404);

        return Storage::disk('secure')->download($proof->file_path, $proof->original_name);
    }

    public function destroy(Invoice $invoice): RedirectResponse
    {
        $this->authorize('cancel', $invoice);

        // The «no receipt yet» guard lives in the service, under the invoice lock.
        $this->service->cancel($invoice, request()->user());

        return redirect()->route('finance.invoices.index')
            ->with('success', "تم إلغاء الفاتورة {$invoice->invoice_number}");
    }

    public function pdf(Invoice $invoice): HttpResponse
    {
        $this->authorize('view', $invoice);

        return $this->service->streamPdf($invoice);
    }
}
