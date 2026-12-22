<?php

namespace App\Http\Controllers\Portal;

use App\Enums\AdvisoryContractStage;
use App\Enums\ContractStatus;
use App\Enums\HearingStatus;
use App\Enums\InvoiceStatus;
use App\Enums\LegalRequestStatus;
use App\Enums\ObligationStatus;
use App\Http\Controllers\Controller;
use App\Models\FeeContract;
use App\Models\Hearing;
use App\Models\Invoice;
use App\Models\LegalRequest;
use App\Support\Features;
use App\Support\Portal\PortalShapes;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;
use Inertia\Response;

class PortalDashboardController extends Controller
{
    public function index(): Response
    {
        $client  = Auth::guard('client')->user();
        $shapes  = new PortalShapes;

        // Read with an explicit column list and shipped shaped: a hearing's
        // notes and reminder settings never reach the portal.
        $nextHearing = Hearing::query()
            ->select(PortalShapes::HEARING_COLUMNS)
            ->whereIn('case_id', $client->cases()->select('id'))
            ->where('status', HearingStatus::Scheduled->value)
            ->whereDate('scheduled_at', '>=', now()->toDateString())
            ->with(['legalCase:id,case_number,subject', 'court:id,name'])
            ->orderBy('scheduled_at')
            ->first();

        // Only what the call-to-action card prints — never the raw contract
        // (terms, rejection reason) on the portal's busiest page.
        $pendingContracts = $client->contracts()
            ->select(['id', 'client_id', 'case_id', 'contract_number', 'amount', 'status', 'created_at'])
            ->where('status', ContractStatus::PendingApproval->value)
            ->with('case:id,case_number')
            ->withSum('installments as total_billable', 'total_amount')
            ->orderByDesc('created_at')
            ->get()
            ->map(fn (FeeContract $c) => [
                'id'              => $c->id,
                'contract_number' => $c->contract_number,
                'amount'          => $c->amount,
                'total_billable'  => $c->total_billable,
                'case'            => $c->case ? ['id' => $c->case->id, 'case_number' => $c->case->case_number] : null,
            ]);

        $unpaidInvoices = $client->invoices()
            ->whereIn('status', [
                InvoiceStatus::Sent->value,
                InvoiceStatus::PartiallyPaid->value,
                InvoiceStatus::Overdue->value,
            ])
            ->withSum('receipts as paid_total', 'amount_collected')
            ->get();

        $outstanding = $unpaidInvoices->sum(
            fn ($inv) => max(0, round((float) $inv->total - (float) $inv->paid_total, 2)),
        );

        $recentInvoices = $client->invoices()
            ->select(['id', 'client_id', 'invoice_number', 'issued_at', 'due_at', 'total', 'status', 'created_at'])
            ->withSum('receipts as paid_total', 'amount_collected')
            ->orderByDesc('created_at')
            ->limit(5)
            ->get()
            ->map(fn (Invoice $inv) => [
                'id'             => $inv->id,
                'invoice_number' => $inv->invoice_number,
                'issued_at'      => $inv->issued_at?->toDateString(),
                'due_at'         => $inv->due_at?->toDateString(),
                'total'          => $inv->total,
                'paid_total'     => $inv->paid_total,
                'status'         => $inv->status->value,
            ]);

        // Everything below belongs to the advisory module. Where the office did
        // not buy it, the queries are not run at all — this page is the portal's
        // busiest, and three of its statements would otherwise scan tables the
        // client can never reach. The three props go out absent (not zeroed):
        // Portal/Dashboard.tsx types them optional and drops the cards, so a
        // literal 0 would be a claim rather than a silence.
        $advisoryEnabled = Features::enabled('advisory');

        // The one thing on this page the company must ACT on, so it is loaded
        // with the same weight as a pending contract. Shaped rather than passed
        // raw: a legal request carries internal fields (assignee, rejection
        // reason, requesting department) that have no business in the portal.
        $pendingRequests = $advisoryEnabled
            ? $client->legalRequests()
                ->where('status', LegalRequestStatus::PendingClient->value)
                ->orderByDesc('updated_at')
                ->limit(5)
                ->get(['id', 'request_number', 'subject', 'type', 'updated_at'])
                ->map(fn (LegalRequest $r) => [
                    'id'             => $r->id,
                    'request_number' => $r->request_number,
                    'subject'        => $r->subject,
                    'type'           => $r->type,
                    'updated_at'     => $r->updated_at?->toISOString(),
                ])
            : collect();

        // S6 — two figures, one query. The company cannot act on either from
        // here, so neither gets a list: they are a prompt to open the right
        // screen, not a work queue.
        $advisory = $advisoryEnabled
            ? $client->newQuery()
                ->whereKey($client->id)
                ->selectRaw(
                    '(select count(*) from obligations o where o.client_id = clients.id'
                    .'   and o.status in (?, ?) and o.due_date <= ?) as obligations_due,'
                    .' (select count(*) from advisory_contracts ac where ac.client_id = clients.id'
                    .'   and ac.stage = ? and ac.end_date is not null'
                    .'   and ac.end_date >= ? and ac.end_date <= ?) as contracts_expiring',
                    [
                        ...ObligationStatus::liveValues(), today()->addDays(30)->toDateString(),
                        AdvisoryContractStage::Signed->value,
                        today()->toDateString(), today()->addDays(30)->toDateString(),
                    ],
                )
                ->first()
            : null;

        return Inertia::render('Portal/Dashboard', [
            'client' => ['id' => $client->id, 'name' => $client->name],
            'stats'  => [
                'activeCases'       => $client->cases()->whereIn('status', ['new', 'active', 'suspended'])->count(),
                'totalCases'        => $client->cases()->count(),
                'pendingContracts'  => $pendingContracts->count(),
                'unpaidInvoices'    => $unpaidInvoices->count(),
                'outstanding'       => round((float) $outstanding, 2),
                ...($advisoryEnabled ? [
                    'pendingRequests'   => $pendingRequests->count(),
                    'obligationsDue'    => (int) $advisory->obligations_due,
                    'contractsExpiring' => (int) $advisory->contracts_expiring,
                ] : []),
            ],
            'nextHearing'      => $nextHearing ? $shapes->hearingRow($nextHearing) : null,
            'pendingContracts' => $pendingContracts,
            'pendingRequests'  => $pendingRequests,
            'recentInvoices'   => $recentInvoices,
        ]);
    }
}
