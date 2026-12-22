<?php

declare(strict_types=1);

namespace App\Domain\Dashboard\Services;

use App\Domain\Finance\Queries\UnpaidInvoices;
use App\Enums\AdvisoryContractStage;
use App\Enums\CaseStatus;
use App\Enums\HearingStatus;
use App\Enums\InvoiceStatus;
use App\Enums\LegalRequestStatus;
use App\Enums\ObligationStatus;
use App\Enums\TaskStatus;
use App\Models\AdvisoryContract;
use App\Models\Client;
use App\Models\Court;
use App\Models\Hearing;
use App\Models\Invoice;
use App\Models\LegalCase;
use App\Models\LegalRequest;
use App\Models\Lookup;
use App\Models\Obligation;
use App\Models\OfficeSetting;
use App\Models\Receipt;
use App\Models\Task;
use App\Models\User;
use App\Support\Features;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;

/**
 * Everything the staff dashboard shows, computed for one user.
 *
 * Two rules hold for every figure on the page:
 *
 *  1. **A section exists only for a user who may see its records.** Each one is
 *     keyed off the permission that guards the records themselves (the `.view`
 *     scope), and a user without it gets `null` — absent, never zero. The old
 *     controller filtered only when the scope was `own`, so a role WITHOUT the
 *     permission fell through to the whole office's figures.
 *  2. **Every list query goes through the model's own `visibleTo()` scope**, the
 *     same one the index screens use, so the dashboard can never disagree with
 *     the list a figure links to.
 *
 * Dates leave this class as `Y-m-d` strings and times as `H:i`, formatted here
 * at the application timezone. A plain `date` cast serialises through UTC and
 * shifts a calendar day back by one (see resources/js/lib/dates.ts).
 */
final class DashboardService
{
    private const OPEN_CASES = [CaseStatus::New, CaseStatus::Active, CaseStatus::Suspended];

    private const CLOSED_CASES = [CaseStatus::Closed, CaseStatus::Completed];

    private const OPEN_REQUESTS = [
        LegalRequestStatus::New, LegalRequestStatus::InProgress,
        LegalRequestStatus::UnderReview, LegalRequestStatus::PendingClient,
    ];

    private const LIVE_OBLIGATIONS = [ObligationStatus::Open, ObligationStatus::Overdue];

    private CarbonImmutable $now;

    private CarbonImmutable $today;

    /** @var array<string, int>|null  Shared by the KPI strip and the advisory card. */
    private ?array $pipelineMemo = null;

    private ?int $unassignedMemo = null;

    public function __construct()
    {
        $this->now   = CarbonImmutable::now();
        $this->today = $this->now->startOfDay();
    }

    /**
     * The page props. Every section is a closure: Inertia resolves all of them
     * on a full visit, but a partial reload (`only: ['docket']`, when the user
     * pages through weeks) runs the one it asked for and nothing else.
     *
     * @return array<string, mixed>
     */
    public function build(User $user, ?string $week = null): array
    {
        $access = $this->access($user);

        return [
            'today'           => $this->today->toDateString(),
            'generatedAt'     => $this->now->format('H:i'),
            'firstName'       => $this->firstName($user->name),
            'access'          => $access,
            'kpis'            => fn () => $this->kpis($user, $access),
            'attention'       => fn () => $this->attention($user, $access),
            'docket'          => fn () => $this->docket($user, $access, $week),
            'recentCases'     => fn () => $access['cases'] ? $this->recentCases($user) : null,
            'caseTypes'       => fn () => $access['cases'] ? $this->caseTypes($user) : null,
            'tasksByPriority' => fn () => $access['tasks'] ? $this->tasksByPriority($user) : null,
            'finance'         => fn () => $access['finance'] ? $this->finance() : null,
            'advisory'        => fn () => $this->advisory($user, $access),
            'team'            => fn () => $this->team($access),
            'onboarding'      => fn () => $this->onboarding($user),
        ];
    }

    /* ── Access ─────────────────────────────────────────────────────────── */

    /**
     * Which sections this user may see, and at what scope.
     *
     * Record sections hang off the `.view` scope: `all` | `own` | null. Finance
     * is office-wide data with no `own` list scope on the server, so it shows
     * only to a holder of the list permission at scope `all`.
     *
     * @return array<string, mixed>
     */
    private function access(User $user): array
    {
        $scope = fn (string $key): ?string => $user->permissionScope($key);

        return [
            'cases'       => $scope('cases.view'),
            'hearings'    => $scope('hearings.view'),
            'tasks'       => $scope('tasks.view'),
            'finance'     => UnpaidInvoices::visibleTo($user),
            'requests'    => $scope('advisory.requests.view'),
            'obligations' => $scope('advisory.obligations.view'),
            'contracts'   => $scope('advisory.contracts.view'),
            'assign'      => $user->hasPermission('advisory.requests.assign'),
            'approve'     => $user->hasPermission('advisory.requests.approve'),
        ];
    }

    /* ── KPI strip ──────────────────────────────────────────────────────── */

    /**
     * @param  array<string, mixed>  $access
     * @return array<string, mixed>
     */
    private function kpis(User $user, array $access): array
    {
        return [
            'cases'       => $access['cases'] ? $this->caseCounts($user) : null,
            'hearings'    => $access['hearings'] ? $this->hearingCounts($user) : null,
            'tasks'       => $access['tasks'] ? $this->taskCounts($user) : null,
            'revenue'     => $access['finance'] ? $this->revenue() : null,
            'receivables' => $access['finance'] ? $this->receivables() : null,
            'requests'    => $access['requests'] ? $this->requestCounts($user, $access) : null,
        ];
    }

    /** @return array{active:int, total:int, closed:int} */
    private function caseCounts(User $user): array
    {
        $row = LegalCase::query()->visibleTo($user)->toBase()
            ->selectRaw(
                'COUNT(*) AS total, '
                .'COUNT(*) FILTER (WHERE status IN (?, ?, ?)) AS active, '
                .'COUNT(*) FILTER (WHERE status IN (?, ?)) AS closed',
                [...$this->values(self::OPEN_CASES), ...$this->values(self::CLOSED_CASES)],
            )
            ->first();

        return [
            'active' => (int) $row->active,
            'total'  => (int) $row->total,
            'closed' => (int) $row->closed,
        ];
    }

    /** @return array{next7:int, nearest:array{date:string, time:string}|null} */
    private function hearingCounts(User $user): array
    {
        $upcoming = fn (): Builder => Hearing::query()->visibleTo($user)
            ->where('status', HearingStatus::Scheduled->value)
            ->where('scheduled_at', '>=', $this->now);

        $next7 = $upcoming()
            ->where('scheduled_at', '<=', $this->today->addDays(7)->endOfDay())
            ->count();

        $nearest = $upcoming()->orderBy('scheduled_at')->first(['id', 'scheduled_at']);

        return [
            'next7'   => $next7,
            'nearest' => $nearest ? [
                'date' => $nearest->scheduled_at->format('Y-m-d'),
                'time' => $nearest->scheduled_at->format('H:i'),
            ] : null,
        ];
    }

    /** @return array{open:int, overdue:int, dueToday:int} */
    private function taskCounts(User $user): array
    {
        $today = $this->today->toDateString();

        $row = Task::query()->visibleTo($user)
            ->where('status', '!=', TaskStatus::Completed->value)
            ->toBase()
            ->selectRaw(
                'COUNT(*) AS open, '
                .'COUNT(*) FILTER (WHERE due_date < ?) AS overdue, '
                .'COUNT(*) FILTER (WHERE due_date = ?) AS due_today',
                [$today, $today],
            )
            ->first();

        return [
            'open'     => (int) $row->open,
            'overdue'  => (int) $row->overdue,
            'dueToday' => (int) $row->due_today,
        ];
    }

    /** @return array{month:float, previous:float, changePct:int|null, monthKey:string, previousKey:string} */
    private function revenue(): array
    {
        $monthStart = $this->today->startOfMonth();
        $prevStart  = $monthStart->subMonthNoOverflow();

        $row = Receipt::query()->toBase()
            ->selectRaw(
                'COALESCE(SUM(amount_collected) FILTER (WHERE paid_at >= ? AND paid_at <= ?), 0) AS month, '
                .'COALESCE(SUM(amount_collected) FILTER (WHERE paid_at >= ? AND paid_at < ?), 0) AS previous',
                [
                    $monthStart->toDateString(), $monthStart->endOfMonth()->toDateString(),
                    $prevStart->toDateString(), $monthStart->toDateString(),
                ],
            )
            ->first();

        $month    = round((float) $row->month, 2);
        $previous = round((float) $row->previous, 2);

        return [
            'month'       => $month,
            'previous'    => $previous,
            'changePct'   => $previous > 0 ? (int) round(($month - $previous) / $previous * 100) : null,
            'monthKey'    => $monthStart->format('Y-m'),
            'previousKey' => $prevStart->format('Y-m'),
        ];
    }

    /** @return array{outstanding:float, overdueAmount:float, overdueCount:int} */
    private function receivables(): array
    {
        $today = $this->today->toDateString();

        $row = DB::query()->fromSub($this->unpaidInvoices(), 'u')
            ->where('remaining', '>', 0)
            ->selectRaw(
                'COALESCE(SUM(remaining), 0) AS outstanding, '
                .'COALESCE(SUM(remaining) FILTER (WHERE due_at < ?), 0) AS overdue_amount, '
                .'COUNT(*) FILTER (WHERE due_at < ?) AS overdue_count',
                [$today, $today],
            )
            ->first();

        return [
            'outstanding'   => round((float) $row->outstanding, 2),
            'overdueAmount' => round((float) $row->overdue_amount, 2),
            'overdueCount'  => (int) $row->overdue_count,
        ];
    }

    /**
     * @param  array<string, mixed>  $access
     * @return array<string, int|null>
     */
    private function requestCounts(User $user, array $access): array
    {
        $counts = $this->requestPipeline($user);

        return [
            'open'          => array_sum($counts),
            'underReview'   => $counts[LegalRequestStatus::UnderReview->value],
            'pendingClient' => $counts[LegalRequestStatus::PendingClient->value],
            // Only a holder of `assign` is asked to act on the unassigned inbox.
            'unassigned'    => $access['assign'] ? $this->unassignedCount($user) : null,
        ];
    }

    /* ── Needs action ───────────────────────────────────────────────────── */

    /**
     * One row per KIND of problem, carrying the most urgent record of that kind
     * and how many more there are. Each kind is queried only for a user who may
     * both see its records and act on them.
     *
     * @param  array<string, mixed>  $access
     * @return list<array<string, mixed>>
     */
    private function attention(User $user, array $access): array
    {
        $items = [
            $access['hearings'] ? $this->hearingsWithoutMinutes($user) : null,
            $access['finance'] ? $this->overdueInvoices($user) : null,
            $access['tasks'] ? $this->overdueTasks($user) : null,
            $access['requests'] && $access['assign'] ? $this->unassignedItem($user) : null,
            $access['requests'] && $access['approve'] ? $this->awaitingApproval($user) : null,
            $access['contracts'] ? $this->contractsDue($user) : null,
            $access['obligations'] ? $this->obligationsDue($user) : null,
        ];

        return array_values(array_filter($items));
    }

    /** @return array<string, mixed>|null */
    private function hearingsWithoutMinutes(User $user): ?array
    {
        $query = Hearing::query()->visibleTo($user)
            ->where('status', HearingStatus::Scheduled->value)
            ->where('scheduled_at', '<', $this->now);

        $count = (clone $query)->count();
        if ($count === 0) {
            return null;
        }

        $hearing = $query->with(['legalCase:id,case_number,subject,lawyer_id', 'court:id,name,city', 'lawyer:id,name'])
            ->orderBy('scheduled_at')
            ->first();

        if (! $hearing) {
            return null;
        }

        $canRecord = $user->can('addMinutes', $hearing);

        return [
            'key'      => 'hearings_without_minutes',
            'group'    => 'lit',
            'tone'     => 'danger',
            'icon'     => 'gavel',
            'kind'     => 'جلسة انقضت دون محضر',
            'count'    => $count,
            'code'     => $hearing->legalCase?->case_number,
            'title'    => $hearing->legalCase?->subject ?? 'جلسة',
            'date'     => $hearing->scheduled_at->format('Y-m-d'),
            'time'     => $hearing->scheduled_at->format('H:i'),
            'days'     => $this->daysFromToday($hearing->scheduled_at),
            'meta'     => array_values(array_filter([$this->courtName($hearing->court), $hearing->lawyer?->name])),
            'href'     => "/hearings/{$hearing->id}",
            'action'   => $canRecord
                ? ['label' => 'تسجيل المحضر', 'href' => "/hearings/{$hearing->id}/minutes"]
                : ['label' => 'فتح الجلسة', 'href' => "/hearings/{$hearing->id}"],
            'moreHref' => $user->hasPermission('hearings.viewAny') ? '/hearings?status=scheduled' : null,
        ];
    }

    /** @return array<string, mixed>|null */
    private function overdueInvoices(User $user): ?array
    {
        $today = $this->today->toDateString();

        $overdue = DB::query()->fromSub($this->unpaidInvoices(), 'u')
            ->where('remaining', '>', 0)
            ->where('due_at', '<', $today);

        $count = (clone $overdue)->count();
        if ($count === 0) {
            return null;
        }

        $first = $overdue->join('clients', 'clients.id', '=', 'u.client_id')
            ->orderBy('u.due_at')
            ->first(['u.id', 'u.invoice_number', 'u.due_at', 'u.remaining', 'clients.name', 'clients.company_name']);

        if (! $first) {
            return null;
        }

        return [
            'key'      => 'overdue_invoices',
            'group'    => 'fin',
            'tone'     => 'danger',
            'icon'     => 'receipt',
            'kind'     => 'فاتورة تجاوزت استحقاقها',
            'count'    => $count,
            'code'     => $first->invoice_number,
            'title'    => $first->company_name ?: $first->name,
            'date'     => $first->due_at,
            'time'     => null,
            'days'     => $this->daysFromToday(CarbonImmutable::parse($first->due_at)),
            'amount'   => round((float) $first->remaining, 2),
            'meta'     => [],
            'href'     => "/finance/invoices/{$first->id}",
            'action'   => ['label' => 'فتح الفاتورة', 'href' => "/finance/invoices/{$first->id}"],
            'moreHref' => $user->hasPermission('finance.invoices.viewAny') ? '/finance/invoices?status=overdue' : null,
        ];
    }

    /** @return array<string, mixed>|null */
    private function overdueTasks(User $user): ?array
    {
        $query = Task::query()->visibleTo($user)
            ->where('status', '!=', TaskStatus::Completed->value)
            ->where('due_date', '<', $this->today->toDateString());

        $count = (clone $query)->count();
        if ($count === 0) {
            return null;
        }

        $task = $query->with(['case:id,case_number', 'assignee:id,name'])->orderBy('due_date')->first();

        if (! $task) {
            return null;
        }

        return [
            'key'      => 'overdue_tasks',
            'group'    => 'lit',
            'tone'     => 'danger',
            'icon'     => 'clipboard-list',
            'kind'     => 'مهمة متأخرة',
            'count'    => $count,
            'code'     => $task->case?->case_number,
            'title'    => $task->title,
            'date'     => $task->due_date->format('Y-m-d'),
            'time'     => null,
            'days'     => $this->daysFromToday($task->due_date),
            'meta'     => array_values(array_filter([
                'أولوية '.($this->labels('task_priority')[$task->priority] ?? $task->priority),
                $task->assignee?->name,
            ])),
            'href'     => "/tasks/{$task->id}",
            'action'   => ['label' => 'فتح المهمة', 'href' => "/tasks/{$task->id}"],
            'moreHref' => $user->hasPermission('tasks.viewAny') ? '/tasks?due=overdue' : null,
        ];
    }

    /** @return array<string, mixed>|null */
    private function unassignedItem(User $user): ?array
    {
        $count = $this->unassignedCount($user);
        if ($count === 0) {
            return null;
        }

        $request = $this->unassignedRequests($user)
            ->with('client:id,name,company_name')
            ->orderBy('created_at')
            ->first();

        if (! $request) {
            return null;
        }

        return $this->requestItem($user, $request, $count, [
            'key'      => 'unassigned_requests',
            'tone'     => 'warning',
            'icon'     => 'briefcase',
            'kind'     => 'طلب دون إسناد',
            'action'   => 'إسناد',
            'days'     => $this->daysFromToday($request->created_at),
            'moreHref' => '/advisory/requests?unassigned=1',
        ]);
    }

    /** @return array<string, mixed>|null */
    private function awaitingApproval(User $user): ?array
    {
        $query = LegalRequest::query()->visibleTo($user)
            ->where('status', LegalRequestStatus::UnderReview->value);

        $count = (clone $query)->count();
        if ($count === 0) {
            return null;
        }

        $request = $query->with(['client:id,name,company_name', 'assignee:id,name'])->orderBy('updated_at')->first();

        if (! $request) {
            return null;
        }

        return $this->requestItem($user, $request, $count, [
            'key'      => 'awaiting_approval',
            'tone'     => 'warning',
            'icon'     => 'shield-check',
            'kind'     => 'بانتظار اعتمادك الداخلي',
            'action'   => 'مراجعة',
            'days'     => null,
            'moreHref' => '/advisory/requests?status=under_review',
        ]);
    }

    /**
     * @param  array<string, mixed>  $spec
     * @return array<string, mixed>
     */
    private function requestItem(User $user, LegalRequest $request, int $count, array $spec): array
    {
        return [
            'key'      => $spec['key'],
            'group'    => 'adv',
            'tone'     => $spec['tone'],
            'icon'     => $spec['icon'],
            'kind'     => $spec['kind'],
            'count'    => $count,
            'code'     => $request->request_number,
            'title'    => $request->subject,
            'date'     => null,
            'time'     => null,
            'days'     => $spec['days'],
            'meta'     => array_values(array_filter([
                $this->clientName($request->client),
                $request->relationLoaded('assignee') ? $request->assignee?->name : null,
            ])),
            'href'     => "/advisory/requests/{$request->id}",
            'action'   => ['label' => $spec['action'], 'href' => "/advisory/requests/{$request->id}"],
            'moreHref' => $user->hasPermission('advisory.requests.viewAny') ? $spec['moreHref'] : null,
        ];
    }

    /** @return array<string, mixed>|null */
    private function contractsDue(User $user): ?array
    {
        $from  = $this->today->toDateString();
        $until = $this->today->addDays(30)->toDateString();

        $query = AdvisoryContract::query()->visibleTo($user)
            ->where('stage', AdvisoryContractStage::Signed->value)
            ->where(fn (Builder $q) => $q
                ->whereBetween('renewal_date', [$from, $until])
                ->orWhereBetween('end_date', [$from, $until]));

        $count = (clone $query)->count();
        if ($count === 0) {
            return null;
        }

        $contract = $query->with('client:id,name,company_name')
            ->orderByRaw('LEAST(COALESCE(renewal_date, end_date), COALESCE(end_date, renewal_date))')
            ->first();

        if (! $contract) {
            return null;
        }

        // Whichever of the two dates comes first inside the window is the one to act on.
        $renewal = $contract->renewal_date && $contract->renewal_date->toDateString() >= $from
            && $contract->renewal_date->toDateString() <= $until;
        $endsSoon = $contract->end_date && $contract->end_date->toDateString() >= $from
            && $contract->end_date->toDateString() <= $until;
        $byRenewal = $renewal && (! $endsSoon || $contract->renewal_date->lte($contract->end_date));
        $date = $byRenewal ? $contract->renewal_date : $contract->end_date;

        return [
            'key'      => 'contracts_due',
            'group'    => 'adv',
            'tone'     => 'warning',
            'icon'     => 'file-check',
            'kind'     => $byRenewal ? 'موعد تجديد عقد يقترب' : 'عقد يقترب من الانتهاء',
            'count'    => $count,
            'code'     => $contract->contract_number,
            'title'    => $contract->title,
            'date'     => $date->format('Y-m-d'),
            'time'     => null,
            'days'     => $this->daysFromToday($date),
            'meta'     => array_values(array_filter([$this->clientName($contract->client)])),
            'href'     => "/advisory/contracts/{$contract->id}",
            'action'   => ['label' => 'فتح العقد', 'href' => "/advisory/contracts/{$contract->id}"],
            'moreHref' => $user->hasPermission('advisory.contracts.viewAny') ? '/advisory/contracts?window=30' : null,
        ];
    }

    /** @return array<string, mixed>|null */
    private function obligationsDue(User $user): ?array
    {
        $query = Obligation::query()->visibleTo($user)
            ->whereIn('status', $this->values(self::LIVE_OBLIGATIONS))
            ->where('due_date', '<=', $this->today->addDays(7)->toDateString());

        $count = (clone $query)->count();
        if ($count === 0) {
            return null;
        }

        $obligation = $query->with(['client:id,name,company_name', 'responsible:id,name'])->orderBy('due_date')->first();

        if (! $obligation) {
            return null;
        }

        $late = $obligation->due_date->lt($this->today);

        return [
            'key'      => 'obligations_due',
            'group'    => 'adv',
            'tone'     => $late ? 'danger' : 'warning',
            'icon'     => 'calendar-clock',
            'kind'     => $late ? 'التزام متأخر' : 'التزام يستحق خلال أسبوع',
            'count'    => $count,
            'code'     => null,
            'title'    => $obligation->title,
            'date'     => $obligation->due_date->format('Y-m-d'),
            'time'     => null,
            'days'     => $this->daysFromToday($obligation->due_date),
            'meta'     => array_values(array_filter([
                $this->clientName($obligation->client),
                $obligation->responsible?->name,
            ])),
            'href'     => "/advisory/obligations/{$obligation->id}",
            'action'   => ['label' => 'فتح الالتزام', 'href' => "/advisory/obligations/{$obligation->id}"],
            'moreHref' => $user->hasPermission('advisory.obligations.viewAny') ? '/advisory/obligations?bucket=overdue' : null,
        ];
    }

    /* ── Court week ─────────────────────────────────────────────────────── */

    /**
     * Sunday → Saturday around the requested day (today by default): hearings
     * that are not cancelled, and tasks still open, each on its own date.
     *
     * @param  array<string, mixed>  $access
     * @return array<string, mixed>|null
     */
    private function docket(User $user, array $access, ?string $week): ?array
    {
        if (! $access['hearings'] && ! $access['tasks']) {
            return null;
        }

        $start = $this->weekStart($week);
        $end   = $start->addDays(6);

        $days = [];
        for ($d = 0; $d < 7; $d++) {
            $days[$start->addDays($d)->toDateString()] = ['date' => $start->addDays($d)->toDateString(), 'hearings' => [], 'tasks' => []];
        }

        if ($access['hearings']) {
            $types = $this->labels('hearing_type');

            Hearing::query()->visibleTo($user)
                ->with(['legalCase:id,case_number,subject,lawyer_id', 'court:id,name,city', 'lawyer:id,name'])
                ->where('status', '!=', HearingStatus::Cancelled->value)
                ->whereBetween('scheduled_at', [$start->startOfDay(), $end->endOfDay()])
                ->orderBy('scheduled_at')
                ->get()
                ->each(function (Hearing $h) use (&$days, $types): void {
                    $date = $h->scheduled_at->format('Y-m-d');
                    if (! isset($days[$date])) {
                        return;
                    }

                    $days[$date]['hearings'][] = [
                        'id'       => $h->id,
                        'time'     => $h->scheduled_at->format('H:i'),
                        'type'     => $types[$h->type] ?? $h->type,
                        'caseNo'   => $h->legalCase?->case_number,
                        'title'    => $h->legalCase?->subject ?? 'جلسة',
                        'court'    => $this->courtName($h->court),
                        'division' => $h->court_division,
                        'lawyer'   => $h->lawyer?->name,
                        'status'   => $this->hearingStatus($h),
                    ];
                });
        }

        if ($access['tasks']) {
            $priorities = $this->labels('task_priority');

            Task::query()->visibleTo($user)
                ->with(['case:id,case_number', 'assignee:id,name'])
                ->where('status', '!=', TaskStatus::Completed->value)
                ->whereBetween('due_date', [$start->toDateString(), $end->toDateString()])
                ->orderBy('due_date')
                ->orderBy('title')
                ->get()
                ->each(function (Task $t) use (&$days, $priorities): void {
                    $date = $t->due_date->format('Y-m-d');
                    if (! isset($days[$date])) {
                        return;
                    }

                    $late = $date < $this->today->toDateString();

                    $days[$date]['tasks'][] = [
                        'id'       => $t->id,
                        'title'    => $t->title,
                        'caseNo'   => $t->case?->case_number,
                        'assignee' => $t->assignee?->name,
                        'priority' => $priorities[$t->priority] ?? $t->priority,
                        'status'   => $late
                            ? ['label' => TaskStatus::Overdue->label(), 'tone' => 'danger']
                            : ['label' => $t->status->label(), 'tone' => $t->status === TaskStatus::InProgress ? 'info' : ($t->status === TaskStatus::Overdue ? 'danger' : 'neutral')],
                    ];
                });
        }

        return [
            'weekStart' => $start->toDateString(),
            'weekEnd'   => $end->toDateString(),
            'days'      => array_values($days),
        ];
    }

    /** Sunday of the requested week. Anything unparseable falls back to this week. */
    private function weekStart(?string $week): CarbonImmutable
    {
        $day = $this->today;

        if (is_string($week) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $week) === 1) {
            [$y, $m, $d] = array_map('intval', explode('-', $week));

            // checkdate() rather than Carbon's parser: 2026-02-31 must not roll
            // over into March, and a five-digit year must not reach the query.
            if (checkdate($m, $d, $y) && abs($y - (int) $this->today->format('Y')) <= 5) {
                $day = CarbonImmutable::create($y, $m, $d)->startOfDay();
            }
        }

        return $day->startOfWeek(CarbonInterface::SUNDAY);
    }

    /** @return array{label:string, tone:string} */
    private function hearingStatus(Hearing $h): array
    {
        // The same reading as the hearing pages (Hearing::phaseAt).
        return match ($h->phaseAt($this->now)) {
            'held'    => ['label' => HearingStatus::Completed->label(), 'tone' => 'success'],
            'missing' => ['label' => 'بانتظار المحضر', 'tone' => 'danger'],
            default   => ['label' => HearingStatus::Scheduled->label(), 'tone' => 'info'],
        };
    }

    /* ── Lists & breakdowns ─────────────────────────────────────────────── */

    /** @return list<array<string, mixed>> */
    private function recentCases(User $user): array
    {
        $types    = $this->labels('case_type');
        $advisory = Features::enabled('advisory');

        $with = ['client:id,name,company_name,type', 'lawyer:id,name', 'court:id,name,city'];
        if ($advisory) {
            $with[] = 'sourceRequest:id,case_id,request_number';
        }

        return LegalCase::query()->visibleTo($user)
            ->with($with)
            ->latest()
            ->limit(6)
            ->get()
            ->map(fn (LegalCase $c) => [
                'id'            => $c->id,
                'caseNumber'    => $c->case_number,
                'subject'       => $c->subject,
                'client'        => $this->clientName($c->client),
                'type'          => $types[$c->type] ?? $c->type,
                'court'         => $this->courtName($c->court),
                'lawyer'        => $c->lawyer?->name,
                'filedAt'       => $c->filed_at?->format('Y-m-d'),
                'status'        => ['value' => $c->status->value, 'label' => $c->status->label()],
                'sourceRequest' => $advisory ? $c->sourceRequest?->request_number : null,
            ])
            ->all();
    }

    /** @return list<array{label:string, value:int}> */
    private function caseTypes(User $user): array
    {
        $labels = $this->labels('case_type');

        return LegalCase::query()->visibleTo($user)
            ->selectRaw('type, COUNT(*) AS cnt')
            ->groupBy('type')
            ->orderByDesc('cnt')
            ->orderBy('type')
            ->toBase()
            ->get()
            ->map(fn ($r) => ['label' => $labels[$r->type] ?? $r->type, 'value' => (int) $r->cnt])
            ->values()
            ->all();
    }

    /** @return array{items:list<array{key:string, label:string, value:int}>, overdue:int} */
    private function tasksByPriority(User $user): array
    {
        $labels = $this->labels('task_priority');
        $order  = ['high' => 0, 'medium' => 1, 'low' => 2];

        $items = Task::query()->visibleTo($user)
            ->where('status', '!=', TaskStatus::Completed->value)
            ->selectRaw('priority, COUNT(*) AS cnt')
            ->groupBy('priority')
            ->toBase()
            ->get()
            ->map(fn ($r) => ['key' => $r->priority, 'label' => $labels[$r->priority] ?? $r->priority, 'value' => (int) $r->cnt])
            ->sortBy(fn ($r) => $order[$r['key']] ?? 9)
            ->values()
            ->all();

        $overdue = Task::query()->visibleTo($user)
            ->where('status', '!=', TaskStatus::Completed->value)
            ->where('due_date', '<', $this->today->toDateString())
            ->count();

        return ['items' => $items, 'overdue' => $overdue];
    }

    /* ── Finance ────────────────────────────────────────────────────────── */

    /** @return array<string, mixed> */
    private function finance(): array
    {
        $months = $this->financeMonths();
        $current = $months[count($months) - 1];

        // No "collection rate" (collected ÷ invoiced in the same month): a receipt
        // this month usually settles an invoice from an earlier one, so that ratio
        // reads 1,800% in a good month and means nothing. The six-month total is
        // the honest companion figure.
        return [
            'months'      => $months,
            'collected'   => $current['collected'],
            'invoiced'    => $current['invoiced'],
            'sixMonths'   => round(array_sum(array_column($months, 'collected')), 2),
            'aging'       => $this->aging(),
            'topBalances' => $this->topBalances(),
            'receipts'    => $this->latestReceipts(),
        ];
    }

    /** @return list<array{key:string, collected:float, invoiced:float}> */
    private function financeMonths(): array
    {
        $first = $this->today->startOfMonth()->subMonthsNoOverflow(5);
        $last  = $this->today->endOfMonth();

        $collected = Receipt::query()->toBase()
            ->whereBetween('paid_at', [$first->toDateString(), $last->toDateString()])
            ->selectRaw("to_char(paid_at, 'YYYY-MM') AS ym, SUM(amount_collected) AS total")
            ->groupBy('ym')
            ->pluck('total', 'ym');

        $invoiced = Invoice::query()
            ->where('status', '!=', InvoiceStatus::Draft->value)
            ->whereBetween('issued_at', [$first->toDateString(), $last->toDateString()])
            ->toBase()
            ->selectRaw("to_char(issued_at, 'YYYY-MM') AS ym, SUM(total) AS total")
            ->groupBy('ym')
            ->pluck('total', 'ym');

        $rows = [];
        for ($i = 0; $i < 6; $i++) {
            $key = $first->addMonthsNoOverflow($i)->format('Y-m');
            $rows[] = [
                'key'       => $key,
                'collected' => round((float) ($collected[$key] ?? 0), 2),
                'invoiced'  => round((float) ($invoiced[$key] ?? 0), 2),
            ];
        }

        return $rows;
    }

    /** @return array<string, float> */
    private function aging(): array
    {
        $today = $this->today->toDateString();
        $late  = 'CAST(? AS date) - due_at';

        $row = DB::query()->fromSub($this->unpaidInvoices(), 'u')
            ->where('remaining', '>', 0)
            ->selectRaw(
                'COALESCE(SUM(remaining), 0) AS total, '
                ."COALESCE(SUM(remaining) FILTER (WHERE {$late} <= 0), 0) AS not_due, "
                ."COALESCE(SUM(remaining) FILTER (WHERE {$late} BETWEEN 1 AND 30), 0) AS d1_30, "
                ."COALESCE(SUM(remaining) FILTER (WHERE {$late} BETWEEN 31 AND 60), 0) AS d31_60, "
                ."COALESCE(SUM(remaining) FILTER (WHERE {$late} BETWEEN 61 AND 90), 0) AS d61_90, "
                ."COALESCE(SUM(remaining) FILTER (WHERE {$late} > 90), 0) AS d90_plus",
                array_fill(0, 5, $today),
            )
            ->first();

        return [
            'total'   => round((float) $row->total, 2),
            'notDue'  => round((float) $row->not_due, 2),
            'd1_30'   => round((float) $row->d1_30, 2),
            'd31_60'  => round((float) $row->d31_60, 2),
            'd61_90'  => round((float) $row->d61_90, 2),
            'd90Plus' => round((float) $row->d90_plus, 2),
        ];
    }

    /** @return list<array<string, mixed>> */
    private function topBalances(): array
    {
        return DB::query()->fromSub($this->unpaidInvoices(), 'u')
            ->where('u.remaining', '>', 0)
            ->join('clients', 'clients.id', '=', 'u.client_id')
            ->groupBy('u.client_id', 'clients.name', 'clients.company_name')
            ->selectRaw(
                'u.client_id, clients.name, clients.company_name, '
                .'SUM(u.remaining) AS balance, COUNT(*) AS invoices, MIN(u.due_at) AS oldest_due, '
                .'(ARRAY_AGG(u.id ORDER BY u.due_at))[1] AS first_id, '
                .'(ARRAY_AGG(u.invoice_number ORDER BY u.due_at))[1] AS first_number, '
                .'(ARRAY_AGG(u.status ORDER BY u.due_at))[1] AS first_status'
            )
            ->orderByDesc('balance')
            ->orderBy('u.client_id')
            ->limit(5)
            ->get()
            ->map(fn ($r) => [
                'clientId'      => $r->client_id,
                'client'        => $r->company_name ?: $r->name,
                'balance'       => round((float) $r->balance, 2),
                'invoices'      => (int) $r->invoices,
                'invoiceId'     => $r->first_id,
                'invoiceNumber' => $r->first_number,
                'status'        => InvoiceStatus::tryFrom((string) $r->first_status)?->label(),
                'dueDays'       => $this->daysFromToday(CarbonImmutable::parse($r->oldest_due)),
            ])
            ->all();
    }

    /** @return list<array<string, mixed>> */
    private function latestReceipts(): array
    {
        $methods = $this->labels('payment_method');

        return Receipt::query()
            ->with('client:id,name,company_name')
            ->orderByDesc('paid_at')
            ->orderByDesc('created_at')
            ->limit(4)
            ->get(['id', 'receipt_number', 'client_id', 'invoice_id', 'amount_collected', 'payment_method', 'paid_at', 'created_at'])
            ->map(fn (Receipt $r) => [
                'id'        => $r->id,
                'invoiceId' => $r->invoice_id,
                'number'    => $r->receipt_number,
                'client'    => $this->clientName($r->client),
                'amount'    => round((float) $r->amount_collected, 2),
                'method'    => $methods[$r->payment_method] ?? $r->payment_method,
                'paidAt'    => $r->paid_at?->format('Y-m-d'),
            ])
            ->all();
    }

    /**
     * Every live invoice with what is still owed on it. The definition lives in
     * UnpaidInvoices so the clients pages read the very same figures.
     */
    private function unpaidInvoices(): Builder
    {
        return UnpaidInvoices::query();
    }

    /* ── Corporate legal management ─────────────────────────────────────── */

    /**
     * @param  array<string, mixed>  $access
     * @return array<string, mixed>|null
     */
    private function advisory(User $user, array $access): ?array
    {
        if (! $access['requests'] && ! $access['obligations'] && ! $access['contracts']) {
            return null;
        }

        $soon = $this->today->addDays(30)->toDateString();

        return [
            'pipeline'      => $access['requests'] ? $this->requestPipeline($user) : null,
            'unassigned'    => $access['requests'] && $access['assign'] ? $this->unassignedCount($user) : null,
            'obligations30' => $access['obligations']
                ? Obligation::query()->visibleTo($user)
                    ->whereIn('status', $this->values(self::LIVE_OBLIGATIONS))
                    ->where('due_date', '<=', $soon)
                    ->count()
                : null,
            'contracts60'   => $access['contracts']
                ? AdvisoryContract::query()->visibleTo($user)
                    ->where('stage', AdvisoryContractStage::Signed->value)
                    ->whereBetween('end_date', [$this->today->toDateString(), $this->today->addDays(60)->toDateString()])
                    ->count()
                : null,
            'upcoming'      => $this->advisoryUpcoming($user, $access),
        ];
    }

    /** @return array<string, int> status => count, for the four open statuses */
    private function requestPipeline(User $user): array
    {
        if ($this->pipelineMemo !== null) {
            return $this->pipelineMemo;
        }

        $counts = LegalRequest::query()->visibleTo($user)
            ->whereIn('status', $this->values(self::OPEN_REQUESTS))
            ->selectRaw('status, COUNT(*) AS cnt')
            ->groupBy('status')
            ->toBase()
            ->pluck('cnt', 'status');

        $out = [];
        foreach (self::OPEN_REQUESTS as $status) {
            $out[$status->value] = (int) ($counts[$status->value] ?? 0);
        }

        return $this->pipelineMemo = $out;
    }

    private function unassignedCount(User $user): int
    {
        return $this->unassignedMemo ??= $this->unassignedRequests($user)->count();
    }

    /**
     * Unassigned AND still new. Assignment moves a request out of `new` in the
     * same transaction, so any other unassigned row was withdrawn by the
     * company — counting those is why the list's own «غير المُسنَدة» never empties.
     */
    private function unassignedRequests(User $user): Builder
    {
        return LegalRequest::query()->visibleTo($user)
            ->unassigned()
            ->where('status', LegalRequestStatus::New->value);
    }

    /**
     * @param  array<string, mixed>  $access
     * @return list<array<string, mixed>>
     */
    private function advisoryUpcoming(User $user, array $access): array
    {
        $rows = [];

        if ($access['obligations']) {
            Obligation::query()->visibleTo($user)
                ->with('client:id,name,company_name')
                ->whereIn('status', $this->values(self::LIVE_OBLIGATIONS))
                ->orderBy('due_date')
                ->limit(3)
                ->get()
                ->each(function (Obligation $o) use (&$rows): void {
                    $rows[] = [
                        'kind'   => 'obligation',
                        'title'  => $o->title,
                        'client' => $this->clientName($o->client),
                        'date'   => $o->due_date->format('Y-m-d'),
                        'days'   => $this->daysFromToday($o->due_date),
                        'href'   => "/advisory/obligations/{$o->id}",
                    ];
                });
        }

        if ($access['contracts']) {
            AdvisoryContract::query()->visibleTo($user)
                ->with('client:id,name,company_name')
                ->where(fn (Builder $q) => $q
                    ->where(fn (Builder $q) => $q
                        ->where('stage', AdvisoryContractStage::Signed->value)
                        ->whereBetween('end_date', [$this->today->toDateString(), $this->today->addDays(60)->toDateString()]))
                    ->orWhere(fn (Builder $q) => $q
                        ->where('stage', AdvisoryContractStage::Expired->value)
                        ->where('end_date', '>=', $this->today->subDays(30)->toDateString())))
                ->orderBy('end_date')
                ->limit(3)
                ->get()
                ->each(function (AdvisoryContract $c) use (&$rows): void {
                    $rows[] = [
                        'kind'   => $c->stage === AdvisoryContractStage::Expired ? 'contract_expired' : 'contract_end',
                        'title'  => $c->title,
                        'client' => $this->clientName($c->client),
                        'date'   => $c->end_date->format('Y-m-d'),
                        'days'   => $this->daysFromToday($c->end_date),
                        'href'   => "/advisory/contracts/{$c->id}",
                    ];
                });
        }

        usort($rows, fn (array $a, array $b) => strcmp($a['date'], $b['date']));

        return array_slice($rows, 0, 5);
    }

    /* ── Team workload ──────────────────────────────────────────────────── */

    /**
     * Grouped by the person things are assigned to (`lawyer_id`, `assigned_to`),
     * never by role name — admin-composed roles must show up here too. Only for a
     * user who already sees every case and every task.
     *
     * @param  array<string, mixed>  $access
     * @return list<array<string, mixed>>|null
     */
    private function team(array $access): ?array
    {
        if ($access['cases'] !== 'all' || $access['tasks'] !== 'all') {
            return null;
        }

        $cases = LegalCase::query()->toBase()
            ->whereIn('status', $this->values(self::OPEN_CASES))
            ->whereNotNull('lawyer_id')
            ->selectRaw('lawyer_id AS uid, COUNT(*) AS cnt')
            ->groupBy('lawyer_id')
            ->pluck('cnt', 'uid');

        $hearings = $access['hearings'] === 'all'
            ? Hearing::query()->toBase()
                ->where('status', HearingStatus::Scheduled->value)
                ->whereBetween('scheduled_at', [$this->now, $this->today->addDays(7)->endOfDay()])
                ->whereNotNull('lawyer_id')
                ->selectRaw('lawyer_id AS uid, COUNT(*) AS cnt')
                ->groupBy('lawyer_id')
                ->pluck('cnt', 'uid')
            : collect();

        $tasks = Task::query()->toBase()
            ->where('status', '!=', TaskStatus::Completed->value)
            ->whereNotNull('assigned_to')
            ->selectRaw(
                'assigned_to AS uid, COUNT(*) AS open, COUNT(*) FILTER (WHERE due_date < ?) AS overdue',
                [$this->today->toDateString()],
            )
            ->groupBy('assigned_to')
            ->get()
            ->keyBy('uid');

        $ids = collect($cases->keys())->merge($hearings->keys())->merge($tasks->keys())->unique()->values();
        if ($ids->isEmpty()) {
            return [];
        }

        $names = User::query()->whereIn('id', $ids)->pluck('name', 'id');

        return $ids
            ->filter(fn ($id) => $names->has($id))
            ->map(fn ($id) => [
                'userId'       => $id,
                'name'         => $names[$id],
                'activeCases'  => (int) ($cases[$id] ?? 0),
                'hearings7'    => $access['hearings'] === 'all' ? (int) ($hearings[$id] ?? 0) : null,
                'openTasks'    => (int) ($tasks[$id]->open ?? 0),
                'overdueTasks' => (int) ($tasks[$id]->overdue ?? 0),
            ])
            ->sortBy([['openTasks', 'desc'], ['activeCases', 'desc'], ['name', 'asc']])
            ->take(8)
            ->values()
            ->all();
    }

    /* ── First run ──────────────────────────────────────────────────────── */

    /**
     * The setup checklist, only while the office holds neither a client nor a
     * case — the state in which every other figure would read zero. Each step
     * links only for a user allowed to take it.
     *
     * @return array<string, mixed>|null
     */
    private function onboarding(User $user): ?array
    {
        if (Client::query()->exists() || LegalCase::query()->exists()) {
            return null;
        }

        $taxNumber = OfficeSetting::current()?->tax_number;

        $steps = [
            ['key' => 'office',   'done' => filled($taxNumber),                'href' => $user->hasPermission('settings.office') ? '/settings' : null],
            ['key' => 'users',    'done' => User::query()->count() > 1,       'href' => $user->hasPermission('users.create') ? '/users/create' : null],
            ['key' => 'clients',  'done' => false,                             'href' => $user->hasPermission('clients.create') ? '/clients/create' : null],
            ['key' => 'cases',    'done' => false,                             'href' => $user->hasPermission('cases.create') ? '/cases/create' : null],
            ['key' => 'invoices', 'done' => Invoice::query()->exists(),        'href' => $user->hasPermission('finance.invoices.create') ? '/finance/invoices/create' : null],
        ];

        return ['steps' => $steps];
    }

    /* ── Helpers ────────────────────────────────────────────────────────── */

    /** Whole days between today and a date: negative in the past, positive ahead. */
    private function daysFromToday(CarbonInterface $date): int
    {
        return (int) $this->today->diffInDays(CarbonImmutable::parse($date->format('Y-m-d')), false);
    }

    /** @param  list<\BackedEnum>  $cases @return list<string> */
    private function values(array $cases): array
    {
        return array_map(fn (\BackedEnum $c) => (string) $c->value, $cases);
    }

    /** @var array<string, array<string, string>> */
    private array $labelMemo = [];

    /** @return array<string, string> */
    private function labels(string $group): array
    {
        return $this->labelMemo[$group] ??= Lookup::labels($group);
    }

    private function clientName(?Client $client): ?string
    {
        return $client ? ($client->company_name ?: $client->name) : null;
    }

    private function courtName(?Court $court): ?string
    {
        if (! $court) {
            return null;
        }

        return $court->city ? "{$court->name} · {$court->city}" : $court->name;
    }

    private function firstName(?string $name): string
    {
        $parts = preg_split('/\s+/u', trim((string) $name)) ?: [];

        return $parts[0] ?? '';
    }
}
