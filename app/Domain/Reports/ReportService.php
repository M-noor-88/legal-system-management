<?php

declare(strict_types=1);

namespace App\Domain\Reports;

use App\Enums\CaseOutcome;
use App\Enums\CaseStatus;
use App\Enums\HearingStatus;
use App\Enums\InvoiceStatus;
use App\Enums\TaskStatus;
use App\Enums\UserRole;
use App\Models\AdvisoryContract;
use App\Models\Client;
use App\Models\Hearing;
use App\Models\Invoice;
use App\Models\LegalCase;
use App\Models\LegalRequest;
use App\Models\Obligation;
use App\Models\Receipt;
use App\Models\Task;
use App\Models\User;
use Carbon\CarbonInterface;
use Illuminate\Support\Facades\DB;

/**
 * Aggregation engine for the management reports.
 *
 * Every method accepts an inclusive [from, to] window (already normalised to
 * start-of-day / end-of-day by the controller) and returns a plain array ready
 * to hand straight to Inertia or to a CSV stream — no Eloquent models leak out.
 */
class ReportService
{
    /** Open (unfinished) case statuses. */
    private const OPEN_CASE_STATUSES = [
        CaseStatus::New->value,
        CaseStatus::Active->value,
        CaseStatus::Suspended->value,
    ];

    /* ── Financial ─────────────────────────────────────────────────────────── */

    public function financial(CarbonInterface $from, CarbonInterface $to): array
    {
        $collected    = (float) Receipt::whereBetween('paid_at', [$from, $to])->sum('amount_collected');
        $receiptCount = Receipt::whereBetween('paid_at', [$from, $to])->count();

        $invoiced     = (float) Invoice::whereBetween('issued_at', [$from, $to])->sum('total');
        $invoiceCount = Invoice::whereBetween('issued_at', [$from, $to])->count();

        // Outstanding across all live (issued, unpaid) invoices — not window-bound.
        // One aggregate in SQL: each invoice's remainder (never below zero —
        // an over-collected invoice does not offset another's debt), summed.
        // Used to load every unpaid invoice into PHP. Eloquent (not DB::table)
        // so the soft-delete scope still drops deleted invoices.
        $outstanding = (float) (Invoice::query()
            ->whereNotIn('status', [InvoiceStatus::Paid->value, InvoiceStatus::Draft->value])
            ->toBase()
            ->selectRaw(
                'COALESCE(SUM(GREATEST(invoices.total - COALESCE('
                .'(SELECT SUM(receipts.amount_collected) FROM receipts WHERE receipts.invoice_id = invoices.id)'
                .', 0), 0)), 0) AS outstanding'
            )
            ->first()?->outstanding ?? 0);

        $methodLabels = \App\Models\Lookup::labels('payment_method');
        $byPaymentMethod = Receipt::whereBetween('paid_at', [$from, $to])
            ->selectRaw('payment_method, COUNT(*) AS cnt, SUM(amount_collected) AS total')
            ->groupBy('payment_method')
            ->get()
            ->map(fn ($r) => [
                'method' => $r->payment_method,
                'label'  => $methodLabels[$r->payment_method] ?? $r->payment_method,
                'count'  => (int) $r->cnt,
                'total'  => (float) $r->total,
            ])
            ->values()
            ->all();

        $byStatus = Invoice::whereBetween('issued_at', [$from, $to])
            ->selectRaw('status, COUNT(*) AS cnt, SUM(total) AS total')
            ->groupBy('status')
            ->get()
            ->map(fn ($r) => [
                'status' => $r->status->value,
                'label'  => $r->status->label(),
                'count'  => (int) $r->cnt,
                'total'  => (float) $r->total,
            ])
            ->values()
            ->all();

        return [
            'totals' => [
                'invoiced'     => round($invoiced, 2),
                'collected'    => round($collected, 2),
                'outstanding'  => round($outstanding, 2),
                'invoiceCount' => $invoiceCount,
                'receiptCount' => $receiptCount,
            ],
            'byMonth'         => $this->monthlyFinancials($from, $to),
            'byPaymentMethod' => $byPaymentMethod,
            'byStatus'        => $byStatus,
        ];
    }

    /** Collected vs invoiced per calendar month across the window. */
    private function monthlyFinancials(CarbonInterface $from, CarbonInterface $to): array
    {
        $collected = Receipt::whereBetween('paid_at', [$from, $to])
            ->selectRaw("to_char(paid_at, 'YYYY-MM') AS ym, SUM(amount_collected) AS total")
            ->groupBy('ym')->pluck('total', 'ym');

        $invoiced = Invoice::whereBetween('issued_at', [$from, $to])
            ->selectRaw("to_char(issued_at, 'YYYY-MM') AS ym, SUM(total) AS total")
            ->groupBy('ym')->pluck('total', 'ym');

        $rows   = [];
        $cursor = $from->copy()->startOfMonth();
        $end    = $to->copy()->startOfMonth();

        while ($cursor <= $end) {
            $ym = $cursor->format('Y-m');
            $rows[] = [
                'month'     => $ym,
                'label'     => $cursor->locale('ar')->translatedFormat('M Y'),
                'collected' => round((float) ($collected[$ym] ?? 0), 2),
                'invoiced'  => round((float) ($invoiced[$ym] ?? 0), 2),
            ];
            $cursor->addMonth();
        }

        return $rows;
    }

    /* ── Cases ─────────────────────────────────────────────────────────────── */

    public function cases(CarbonInterface $from, CarbonInterface $to): array
    {
        $opened = LegalCase::whereBetween('created_at', [$from, $to]);

        $byStatus = (clone $opened)
            ->selectRaw('status, COUNT(*) AS cnt')->groupBy('status')->get()
            ->map(fn ($r) => ['status' => $r->status->value, 'label' => $r->status->label(), 'count' => (int) $r->cnt])
            ->values()->all();

        $typeLabels = \App\Models\Lookup::labels('case_type');
        $byType = (clone $opened)
            ->selectRaw('type, COUNT(*) AS cnt')->groupBy('type')->get()
            ->map(fn ($r) => ['type' => $r->type, 'label' => $typeLabels[$r->type] ?? $r->type, 'count' => (int) $r->cnt])
            ->values()->all();

        $closedQ      = LegalCase::whereBetween('closed_at', [$from, $to]);
        $closedCount  = (clone $closedQ)->count();
        $decidedCount = (clone $closedQ)->whereNotNull('outcome')->count();
        $wonCount     = (clone $closedQ)->where('outcome', CaseOutcome::Won->value)->count();
        $avgDuration  = (clone $closedQ)->whereNotNull('filed_at')->selectRaw('AVG(closed_at - filed_at) AS d')->value('d');

        $byOutcome = (clone $closedQ)->whereNotNull('outcome')
            ->selectRaw('outcome, COUNT(*) AS cnt')->groupBy('outcome')->get()
            ->map(fn ($r) => ['outcome' => $r->outcome->value, 'label' => $r->outcome->label(), 'count' => (int) $r->cnt])
            ->values()->all();

        return [
            'totals' => [
                'openedCount' => (clone $opened)->count(),
                'closedCount' => $closedCount,
                'winRate'     => $decidedCount > 0 ? round($wonCount / $decidedCount * 100, 1) : null,
                'avgDuration' => $avgDuration !== null ? (int) round((float) $avgDuration) : null,
            ],
            'byStatus'  => $byStatus,
            'byType'    => $byType,
            'byOutcome' => $byOutcome,
        ];
    }

    /* ── Hearings ──────────────────────────────────────────────────────────── */

    public function hearings(CarbonInterface $from, CarbonInterface $to): array
    {
        $base = Hearing::whereBetween('scheduled_at', [$from, $to]);

        $byStatus = (clone $base)
            ->selectRaw('status, COUNT(*) AS cnt')->groupBy('status')->get()
            ->map(fn ($r) => ['status' => $r->status->value, 'label' => $r->status->label(), 'count' => (int) $r->cnt])
            ->values()->all();

        $byLawyer = (clone $base)
            ->selectRaw('lawyer_id, COUNT(*) AS cnt')
            ->groupBy('lawyer_id')
            ->with('lawyer:id,name')
            ->get()
            ->map(fn ($r) => ['lawyer' => $r->lawyer?->name ?? '—', 'count' => (int) $r->cnt])
            ->sortByDesc('count')->values()->all();

        return [
            'totals'   => [
                'total'     => (clone $base)->count(),
                'completed' => (clone $base)->where('status', HearingStatus::Completed->value)->count(),
                'scheduled' => (clone $base)->where('status', HearingStatus::Scheduled->value)->count(),
                'cancelled' => (clone $base)->where('status', HearingStatus::Cancelled->value)->count(),
            ],
            'byStatus' => $byStatus,
            'byLawyer' => $byLawyer,
        ];
    }

    /* ── Tasks ─────────────────────────────────────────────────────────────── */

    public function tasks(CarbonInterface $from, CarbonInterface $to): array
    {
        $base = Task::whereBetween('created_at', [$from, $to]);

        $byStatus = (clone $base)
            ->selectRaw('status, COUNT(*) AS cnt')->groupBy('status')->get()
            ->map(fn ($r) => ['status' => $r->status->value, 'label' => $r->status->label(), 'count' => (int) $r->cnt])
            ->values()->all();

        $priorityLabels = \App\Models\Lookup::labels('task_priority');
        $byPriority = (clone $base)
            ->selectRaw('priority, COUNT(*) AS cnt')->groupBy('priority')->get()
            ->map(fn ($r) => ['priority' => $r->priority, 'label' => $priorityLabels[$r->priority] ?? $r->priority, 'count' => (int) $r->cnt])
            ->values()->all();

        $byAssignee = (clone $base)
            ->selectRaw('assigned_to, COUNT(*) AS cnt')
            ->groupBy('assigned_to')
            ->with('assignee:id,name')
            ->get()
            ->map(fn ($r) => ['assignee' => $r->assignee?->name ?? '—', 'count' => (int) $r->cnt])
            ->sortByDesc('count')->values()->all();

        return [
            'totals' => [
                'total'     => (clone $base)->count(),
                'completed' => (clone $base)->where('status', TaskStatus::Completed->value)->count(),
                'overdue'   => (clone $base)->where('status', TaskStatus::Overdue->value)->count(),
            ],
            'byStatus'   => $byStatus,
            'byPriority' => $byPriority,
            'byAssignee' => $byAssignee,
        ];
    }

    /* ── Lawyer performance ────────────────────────────────────────────────── */

    public function lawyers(CarbonInterface $from, CarbonInterface $to): array
    {
        $lawyers = User::where('role', UserRole::Lawyer->value)->orderBy('name')->get(['id', 'name']);

        $activeCases = LegalCase::whereIn('status', self::OPEN_CASE_STATUSES)
            ->selectRaw('lawyer_id, COUNT(*) AS c')->groupBy('lawyer_id')->pluck('c', 'lawyer_id');

        $hearings = Hearing::whereBetween('scheduled_at', [$from, $to])
            ->selectRaw('lawyer_id, COUNT(*) AS c')->groupBy('lawyer_id')->pluck('c', 'lawyer_id');

        $tasksTotal = Task::whereBetween('created_at', [$from, $to])
            ->selectRaw('assigned_to, COUNT(*) AS c')->groupBy('assigned_to')->pluck('c', 'assigned_to');

        $tasksDone = Task::whereBetween('created_at', [$from, $to])
            ->where('status', TaskStatus::Completed->value)
            ->selectRaw('assigned_to, COUNT(*) AS c')->groupBy('assigned_to')->pluck('c', 'assigned_to');

        // Revenue attributable to a lawyer = receipts on invoices whose contract's case they own.
        $revenue = DB::table('receipts')
            ->join('invoices', 'receipts.invoice_id', '=', 'invoices.id')
            ->join('fee_contracts', 'invoices.contract_id', '=', 'fee_contracts.id')
            ->join('legal_cases', 'fee_contracts.case_id', '=', 'legal_cases.id')
            ->whereBetween('receipts.paid_at', [$from, $to])
            ->whereNull('invoices.deleted_at')
            ->selectRaw('legal_cases.lawyer_id AS lid, SUM(receipts.amount_collected) AS total')
            ->groupBy('legal_cases.lawyer_id')
            ->pluck('total', 'lid');

        return $lawyers->map(fn ($l) => [
            'id'             => $l->id,
            'name'          => $l->name,
            'activeCases'   => (int) ($activeCases[$l->id] ?? 0),
            'hearings'      => (int) ($hearings[$l->id] ?? 0),
            'tasks'         => (int) ($tasksTotal[$l->id] ?? 0),
            'completedTasks' => (int) ($tasksDone[$l->id] ?? 0),
            'revenue'       => round((float) ($revenue[$l->id] ?? 0), 2),
        ])->all();
    }

    /* ── Advisory (corporate legal management) ─────────────────────────────── */

    /**
     * The advisory unit in one payload (requirement 10, D-15).
     *
     * TWO time semantics live in here, and mixing them up is the easiest way to
     * misread the page:
     *
     *  • Requests are a FLOW. Every request figure describes the cohort
     *    REGISTERED inside [from, to] and follows it to wherever it ended up.
     *    One cohort, one window, so «40 وارد / 31 منجز» is a completion rate and
     *    not two unrelated counts.
     *
     *  • Contracts and obligations are a STOCK. They are counted as they stand
     *    today, ignoring the window entirely — the same choice financial()
     *    already makes for `outstanding`. A contract portfolio has no natural
     *    period: "12 contracts signed in Q1" answers nothing anybody asks, while
     *    "4 expiring within 30 days" is the whole reason the screen exists. The
     *    page labels these «الوضع الحالي» so the difference is visible, not
     *    inferred.
     *
     * ⭐ Team performance is grouped by `assigned_to` — actual assignment — and
     * never by role name. lawyers() above still filters `role = 'lawyer'`, which
     * has silently returned nothing for every admin-created role since dynamic
     * RBAC shipped. That bug is not repeated here (D-15).
     *
     * @param  Client|null  $client  narrow the whole report to one client's file
     */
    public function advisory(?Client $client, CarbonInterface $from, CarbonInterface $to): array
    {
        // A fresh builder per figure rather than clone(): selectRaw accumulates,
        // so a shared base would carry the previous aggregate's columns into the
        // next GROUP BY and PostgreSQL would reject it.
        $base = fn () => LegalRequest::whereBetween('created_at', [$from, $to])
            ->when($client, fn ($q) => $q->where('client_id', $client->id));

        // ── Totals: ONE query, seven figures ──────────────────────────────
        // Seven separate ->count() calls would be seven table scans of the same
        // rows (§2.3). The average rides along on the same pass.
        $overdue = "due_date < CURRENT_DATE AND status NOT IN ('completed','converted','cancelled')";

        $t = $base()->selectRaw("
            count(*)                                                    AS total,
            count(*) filter (where assigned_to is null
                             and status = 'new')                        AS unassigned,
            count(*) filter (where status not in ('completed','converted','cancelled')) AS open,
            count(*) filter (where status = 'completed')                AS completed,
            count(*) filter (where status = 'converted')                AS converted,
            count(*) filter (where status = 'cancelled')                AS cancelled,
            count(*) filter (where {$overdue})                          AS overdue,
            avg(extract(epoch from (approved_at - created_at)) / 86400)
                filter (where approved_at is not null)                  AS avg_days
        ")->first();

        $typeLabels = \App\Models\Lookup::labels('legal_request_type');

        $byType = $base()
            ->selectRaw('type, COUNT(*) AS cnt')->groupBy('type')->get()
            ->map(fn ($r) => [
                'type'  => $r->type,
                'label' => $typeLabels[$r->type] ?? $r->type,
                'count' => (int) $r->cnt,
            ])
            ->sortByDesc('count')->values()->all();

        $byStatus = $base()
            ->selectRaw('status, COUNT(*) AS cnt')->groupBy('status')->get()
            ->map(fn ($r) => [
                'status' => $r->status->value,
                'label'  => $r->status->label(),
                'count'  => (int) $r->cnt,
            ])
            ->values()->all();

        return [
            'totals' => [
                'total'      => (int) $t->total,
                'unassigned' => (int) $t->unassigned,
                'open'       => (int) $t->open,
                'completed'  => (int) $t->completed,
                'converted'  => (int) $t->converted,
                'cancelled'  => (int) $t->cancelled,
                'overdue'    => (int) $t->overdue,
                // Null, not 0, when nothing closed in the window: "0 days to
                // close" and "nothing closed" are different facts, and the page
                // renders the second as «—».
                'avgDays'    => $t->avg_days === null ? null : round((float) $t->avg_days, 1),
            ],
            'byType'      => $byType,
            'byStatus'    => $byStatus,
            'byMonth'     => $this->monthlyRequests($client, $from, $to),
            'team'        => $this->advisoryTeam($client, $from, $to),
            'contracts'   => $this->advisoryContracts($client),
            'obligations' => $this->advisoryObligations($client),
        ];
    }

    /** Requests received per calendar month, gaps filled — one series, one query. */
    private function monthlyRequests(?Client $client, CarbonInterface $from, CarbonInterface $to): array
    {
        $received = LegalRequest::whereBetween('created_at', [$from, $to])
            ->when($client, fn ($q) => $q->where('client_id', $client->id))
            ->selectRaw("to_char(created_at, 'YYYY-MM') AS ym, COUNT(*) AS cnt")
            ->groupBy('ym')->pluck('cnt', 'ym');

        $rows   = [];
        $cursor = $from->copy()->startOfMonth();
        $end    = $to->copy()->startOfMonth();

        // Gaps are filled deliberately: a month with no requests is information,
        // and a trend line that skips it draws a slope that never happened.
        while ($cursor <= $end) {
            $ym     = $cursor->format('Y-m');
            $rows[] = [
                'month'    => $ym,
                'label'    => $cursor->locale('ar')->translatedFormat('M Y'),
                'received' => (int) ($received[$ym] ?? 0),
            ];
            $cursor->addMonth();
        }

        return $rows;
    }

    /**
     * Who carried the work, derived from assignment (D-15).
     *
     * The NULL group survives on purpose and is labelled «غير مُسنَد»: unowned
     * requests are the unit's headline failure mode, and dropping them from the
     * one report a manager reads would hide exactly what it exists to show.
     */
    private function advisoryTeam(?Client $client, CarbonInterface $from, CarbonInterface $to): array
    {
        $overdue = "due_date < CURRENT_DATE AND status NOT IN ('completed','converted','cancelled')";

        return LegalRequest::whereBetween('created_at', [$from, $to])
            ->when($client, fn ($q) => $q->where('client_id', $client->id))
            ->selectRaw("
                assigned_to,
                count(*)                                              AS cnt,
                count(*) filter (where status in ('completed','converted')) AS done,
                count(*) filter (where {$overdue})                    AS late,
                avg(extract(epoch from (approved_at - created_at)) / 86400)
                    filter (where approved_at is not null)            AS avg_days
            ")
            ->groupBy('assigned_to')
            ->with('assignee:id,name')
            ->get()
            ->map(fn ($r) => [
                'id'        => $r->assigned_to,
                'name'      => $r->assignee?->name ?? 'غير مُسنَد',
                'total'     => (int) $r->cnt,
                'completed' => (int) $r->done,
                'overdue'   => (int) $r->late,
                'avgDays'   => $r->avg_days === null ? null : round((float) $r->avg_days, 1),
            ])
            ->sortByDesc('total')->values()->all();
    }

    /** The contract portfolio as it stands today — a stock, not a flow. */
    private function advisoryContracts(?Client $client): array
    {
        $r = AdvisoryContract::query()
            ->when($client, fn ($q) => $q->where('client_id', $client->id))
            ->selectRaw("
                count(*)                                       AS total,
                count(*) filter (where stage = 'under_review') AS under_review,
                count(*) filter (where stage = 'reviewed')     AS reviewed,
                count(*) filter (where stage = 'signed')       AS signed,
                count(*) filter (where stage = 'expired')      AS expired,
                count(*) filter (where stage not in ('archived','expired')
                                 and end_date between CURRENT_DATE
                                 and CURRENT_DATE + 30)        AS expiring_soon
            ")->first();

        return [
            'total'        => (int) $r->total,
            'underReview'  => (int) $r->under_review,
            'reviewed'     => (int) $r->reviewed,
            'signed'       => (int) $r->signed,
            'expired'      => (int) $r->expired,
            'expiringSoon' => (int) $r->expiring_soon,
        ];
    }

    /**
     * Deadlines as they stand today, plus the ten that come first.
     *
     * The list is built on the query builder with an explicit column list rather
     * than Eloquent: `obligations.notes` and `responsible_user_id` are
     * office-internal, and a report is one screenshot away from a client's
     * inbox. What is never selected cannot be leaked by a later refactor.
     */
    private function advisoryObligations(?Client $client): array
    {
        $counts = Obligation::query()
            ->when($client, fn ($q) => $q->where('client_id', $client->id))
            ->selectRaw("
                count(*) filter (where status = 'open')    AS open,
                count(*) filter (where status = 'overdue') AS overdue,
                count(*) filter (where status = 'open'
                                 and due_date <= CURRENT_DATE + 30) AS due_soon
            ")->first();

        $upcoming = DB::table('obligations')
            ->join('clients', 'clients.id', '=', 'obligations.client_id')
            ->whereIn('obligations.status', ['open', 'overdue'])
            ->when($client, fn ($q) => $q->where('obligations.client_id', $client->id))
            ->orderBy('obligations.due_date')
            ->limit(10)
            ->get([
                'obligations.id',
                'obligations.title',
                'obligations.due_date',
                'obligations.status',
                DB::raw('COALESCE(NULLIF(clients.company_name, \'\'), clients.name) AS client_name'),
            ])
            ->map(fn ($o) => [
                'id'       => $o->id,
                'title'    => $o->title,
                'dueDate'  => $o->due_date,
                'status'   => $o->status,
                'client'   => $o->client_name,
            ])->all();

        return [
            'open'     => (int) $counts->open,
            'overdue'  => (int) $counts->overdue,
            'dueSoon'  => (int) $counts->due_soon,
            'upcoming' => $upcoming,
        ];
    }
}
