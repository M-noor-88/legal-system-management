<?php

namespace App\Http\Controllers\Finance;

use App\Support\Database\Search;
use App\Support\Http\ListFilters;
use App\Domain\Finance\Services\ReceiptService;
use App\Enums\InvoiceStatus;
use App\Http\Controllers\Controller;
use App\Models\Invoice;
use App\Models\Receipt;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class ReceiptController extends Controller
{
    /** How many unpaid invoices the receipt form offers at once. */
    public const PICKER_LIMIT = 50;

    public function __construct(private ReceiptService $service) {}

    public function index(Request $request): Response
    {
        $this->authorize('viewAny', Receipt::class);

        $receipts = Receipt::query()
            ->visibleTo($request->user())
            ->with(['invoice:id,invoice_number', 'client:id,name', 'recorder:id,name'])
            // One grouped condition (DATA-08), so a future filter cannot be dropped by the OR.
            ->when(ListFilters::text($request->query('search')), fn ($q, $s) => $q->where(fn ($w) => $w
                ->where('receipt_number', 'ilike', Search::contains($s))
                ->orWhereHas('client', fn ($c) => Search::any($c, ['name', 'company_name'], $s))
            ))
            ->orderByDesc('paid_at')
            ->paginate(15)
            ->withQueryString();

        return Inertia::render('Finance/Receipts/Index', [
            'receipts' => $receipts,
            'filters'  => $request->only('search'),
        ]);
    }

    public function create(Request $request): Response
    {
        // Registering a receipt is its own permission — not «issue an invoice».
        $this->authorize('create', Receipt::class);

        $clientId  = ListFilters::uuid($request->query('client_id'));
        $invoiceId = ListFilters::uuid($request->query('invoice_id'));

        // Invoices that still carry an outstanding balance — at most a page of
        // them, the most urgent first, instead of every unpaid invoice ever
        // issued. `?client_id=` narrows the list; `?invoice_id=` (the invoice
        // page's «تسجيل سداد») guarantees that invoice is offered.
        $base = Invoice::query()
            ->visibleTo($request->user())
            ->whereIn('status', array_map(fn (InvoiceStatus $s) => $s->value, ReceiptService::COLLECTABLE))
            ->when($clientId, fn ($q, string $id) => $q->where('client_id', $id));

        $rows = (clone $base)
            ->with('client:id,name')
            ->withSum('receipts as paid_total', 'amount_collected')
            ->orderBy('due_at')
            ->orderBy('invoice_number')
            ->limit(self::PICKER_LIMIT + 1)
            ->get();

        $truncated = $rows->count() > self::PICKER_LIMIT;
        $rows      = $rows->take(self::PICKER_LIMIT);

        if ($invoiceId && ! $rows->contains('id', $invoiceId)) {
            $chosen = (clone $base)->whereKey($invoiceId)
                ->with('client:id,name')
                ->withSum('receipts as paid_total', 'amount_collected')
                ->first();

            if ($chosen) {
                $rows->prepend($chosen);
            }
        }

        $invoices = $rows
            ->map(fn (Invoice $i) => [
                'id'             => $i->id,
                'invoice_number' => $i->invoice_number,
                'client_id'      => $i->client_id,
                'client_name'    => $i->client?->name,
                'total'          => $i->total,
                'remaining'      => round((float) $i->total - (float) ($i->paid_total ?? 0), 2),
            ]);

        return Inertia::render('Finance/Receipts/Create', [
            'invoices'  => $invoices->values(),
            'truncated' => $truncated,
            'filters'   => ['client_id' => $clientId, 'invoice_id' => $invoiceId],
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        // A malformed id is a validation error, never a 500 from the uuid cast.
        $request->validate(['invoice_id' => ['required', 'uuid']]);

        $invoice = Invoice::findOrFail($request->input('invoice_id'));

        $this->authorize('registerReceipt', $invoice);

        // The form's hint only — ReceiptService re-reads the balance under a
        // row lock and is the authority (two clerks can both pass this check).
        $paidSoFar = round((float) $invoice->receipts()->sum('amount_collected'), 2);
        $remaining = round((float) $invoice->total - $paidSoFar, 2);

        if ($remaining <= 0) {
            throw ValidationException::withMessages(['amount_collected' => 'الفاتورة مدفوعة بالكامل']);
        }

        $data = $request->validate([
            'invoice_id'       => ['required', 'uuid', 'exists:invoices,id'],
            'amount_collected' => ['required', 'numeric', 'min:0.01', 'max:' . number_format($remaining, 2, '.', '')],
            'payment_method'   => ['required', Rule::exists('lookups', 'key')->where('group', 'payment_method')],
            'paid_at'          => ['required', 'date'],
            'reference_number' => ['nullable', 'string', 'max:100'],
            'notes'            => ['nullable', 'string', 'max:2000'],
        ]);

        $data['created_by'] = $request->user()->id;

        $receipt = $this->service->register($invoice, $data);

        return redirect()->route('finance.invoices.show', $invoice)
            ->with('success', "تم تسجيل سند القبض {$receipt->receipt_number} وتحديث حالة الفاتورة");
    }

    public function show(Receipt $receipt): Response
    {
        $this->authorize('view', $receipt);

        $receipt->load(['invoice:id,invoice_number,total', 'client:id,name', 'recorder:id,name']);

        return Inertia::render('Finance/Receipts/Show', [
            'receipt' => $receipt,
        ]);
    }
}
