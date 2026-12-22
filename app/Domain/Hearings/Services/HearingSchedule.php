<?php

declare(strict_types=1);

namespace App\Domain\Hearings\Services;

use App\Support\Http\ListFilters;
use App\Domain\Cases\Services\CaseDocket;
use App\Domain\Cases\Services\CaseService;
use App\Enums\HearingStatus;
use App\Models\Court;
use App\Models\Hearing;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;

/**
 * `/hearings` (and `/hearings/calendar`) — the court schedule, computed for one
 * user. Time comes first: a list grouped by day, a week strip, a month grid.
 *
 * The rules every figure obeys:
 *
 *  1. **Everything goes through `Hearing::visibleTo()`** — and a user without
 *     `hearings.view` sees nothing at all, because `visibleTo()` filters
 *     nothing for a user WITHOUT the permission (LIT-10, the case-lawyer half
 *     of «own», is deferred).
 *  2. **A tab is one SQL condition** (`phaseCondition()`), read by the rows and
 *     by its counter alike — «بانتظار المحضر» is `scheduled` + a time that has
 *     passed, computed, never stored (the same reading as Hearing::phaseAt()).
 *  3. **«القادمة» starts NOW, not at the oldest row** (LIT-05): it looks thirty
 *     days ahead unless the viewer picks a period of their own.
 */
final class HearingSchedule
{
    public const TABS = ['upcoming', 'missing', 'held', 'cancelled', 'all'];

    public const VIEWS = ['list', 'week', 'month'];

    public const PER_PAGE = [25, 50, 100];

    /** How far «القادمة» looks ahead when no period is chosen. */
    public const HORIZON_DAYS = 30;

    /** The red band above «القادمة» names this many missing sittings. */
    private const BAND_SHOWN = 3;

    /** The old `?status=` values the dashboard KPI and older links still send. */
    private const LEGACY_STATUS = [
        'scheduled' => 'upcoming',
        'completed' => 'held',
        'cancelled' => 'cancelled',
    ];

    private readonly bool $sees;

    private readonly bool $own;

    private readonly CarbonImmutable $now;

    private readonly CarbonImmutable $today;

    public function __construct(private readonly User $user)
    {
        $scope      = $user->permissionScope('hearings.view');
        $this->sees = $scope !== null;
        $this->own  = $scope === 'own';
        $this->now   = CarbonImmutable::now();
        $this->today = $this->now->startOfDay();
    }

    /** @return array{own:bool} */
    public function access(): array
    {
        return ['own' => $this->own];
    }

    /** The instant every row on the page is judged against, office time. */
    public function now(): string
    {
        return $this->now->format('Y-m-d H:i');
    }

    /* ── Filters ─────────────────────────────────────────────────────────── */

    /**
     * The screen state, normalised and clamped — everything round-trips through
     * the URL, so a pasted link reproduces the screen. `$view` is the route's
     * default: `/hearings/calendar` opens the same page on the month.
     *
     * @return array<string, mixed>
     */
    public function readFilters(Request $request, string $view = 'list'): array
    {
        $perPage = (int) $request->query('per_page', 25);
        $mine    = ! $this->own && $request->query('mine') === '1';
        $legacy  = self::LEGACY_STATUS[(string) $request->query('status')] ?? null;

        $from = $this->day($request->query('from'));
        $to   = $this->day($request->query('to'));
        if ($from && $to && $from > $to) {
            [$from, $to] = [$to, $from];
        }

        $month = (int) $request->query('month');
        $year  = (int) $request->query('year');
        $calendarMonth = $month >= 1 && $month <= 12 && abs($year - (int) $this->today->format('Y')) <= 5;

        return [
            'tab'       => ListFilters::oneOf($request->query('tab'), self::TABS) ?? $legacy ?? 'upcoming',
            'view'      => ListFilters::oneOf($request->query('view'), self::VIEWS) ?? $view,
            'week'      => $this->day($request->query('week')),
            'month'     => $calendarMonth ? $month : null,
            'year'      => $calendarMonth ? $year : null,
            'search'    => ListFilters::text($request->query('search'), 100),
            'type'      => ListFilters::text($request->query('type'), 50),
            // Meaningless at scope `own` — every visible row is already theirs.
            'lawyer_id' => $this->own || $mine ? null : ListFilters::uuid($request->query('lawyer_id')),
            'city'      => ListFilters::text($request->query('city'), 50),
            'from'      => $from,
            'to'        => $to,
            'mine'      => $mine ? '1' : null,
            'per_page'  => in_array($perPage, self::PER_PAGE, true) ? $perPage : 25,
        ];
    }

    /* ── The list ────────────────────────────────────────────────────────── */

    /**
     * One tab of the agenda, paginated; the page groups the rows by day.
     *
     * @param  array<string, mixed>  $filters
     */
    public function rows(array $filters): LengthAwarePaginator
    {
        $query = $this->period($this->scoped($filters), $filters, $filters['tab']);
        $this->whereTab($query, $filters['tab']);

        $direction = $filters['tab'] === 'upcoming' ? 'asc' : 'desc';

        $page = $this->loaded($query)
            ->orderBy('hearings.scheduled_at', $direction)
            // Stable tiebreaker — equal times must not repeat or skip rows across pages.
            ->orderBy('hearings.id')
            ->paginate($filters['per_page'])
            ->withQueryString();

        return $page->through(fn (Hearing $h) => $this->row($h));
    }

    /**
     * The week or month on the calendar: every sitting in the window, any
     * status — a cancelled one is struck through, never silently dropped
     * (LIT-06). The tab does not apply; the search and the selects do.
     *
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function calendar(array $filters): array
    {
        if ($filters['view'] === 'week') {
            $start = $this->weekStart($filters['week']);
            $end   = $start->addDays(6);
        } else {
            $first = CarbonImmutable::create($filters['year'] ?? (int) $this->today->format('Y'), $filters['month'] ?? (int) $this->today->format('n'), 1)->startOfDay();
            $start = $first->startOfWeek(CarbonImmutable::SUNDAY);
            $end   = $first->endOfMonth()->startOfDay()->endOfWeek(CarbonImmutable::SATURDAY)->startOfDay();
        }

        $rows = $this->loaded($this->scoped($filters))
            ->where('hearings.scheduled_at', '>=', $start)
            ->where('hearings.scheduled_at', '<', $end->addDay())
            ->orderBy('hearings.scheduled_at')
            ->orderBy('hearings.id')
            ->get()
            ->map(fn (Hearing $h) => $this->row($h))
            ->all();

        return [
            'view'  => $filters['view'],
            'start' => $start->toDateString(),
            'end'   => $end->toDateString(),
            'month' => $filters['view'] === 'month' ? (int) ($first ?? $start)->format('n') : null,
            'year'  => $filters['view'] === 'month' ? (int) ($first ?? $start)->format('Y') : null,
            'rows'  => $rows,
        ];
    }

    /**
     * Tab counts, honest under the other active filters: each is the number of
     * rows that tab WOULD list — «القادمة» inside its thirty days, the rest
     * unbounded, all of them inside a chosen period.
     *
     * @param  array<string, mixed>  $filters
     * @return array<string, int>
     */
    public function tabCounts(array $filters): array
    {
        $query = $this->scoped($filters);

        if ($filters['from'] || $filters['to']) {
            $this->period($query, $filters, 'all');
        }

        $parts    = [];
        $bindings = [];
        foreach (['upcoming', 'missing', 'held', 'cancelled'] as $tab) {
            [$sql, $b] = $this->phaseCondition($tab);
            if ($tab === 'upcoming' && ! $filters['from'] && ! $filters['to']) {
                $sql .= ' AND hearings.scheduled_at <= ?';
                $b[] = $this->horizon();
            }
            $parts[] = "count(*) FILTER (WHERE {$sql}) AS \"{$tab}\"";
            array_push($bindings, ...$b);
        }

        $row = $query->toBase()->selectRaw('count(*) AS "all", '.implode(', ', $parts), $bindings)->first();

        return collect(self::TABS)->mapWithKeys(fn (string $t) => [$t => (int) $row->{$t}])->all();
    }

    /**
     * The red band pinned above «القادمة»: sittings whose time has passed with
     * no minutes, oldest first, under the same search and selects.
     *
     * @param  array<string, mixed>  $filters
     * @return array{total:int, items: list<array<string, mixed>>}
     */
    public function missed(array $filters): array
    {
        $query = $this->scoped($filters);
        $this->whereTab($query, 'missing');

        $rows = $query
            ->select(['hearings.id', 'hearings.case_id', 'hearings.lawyer_id', 'hearings.scheduled_at', 'hearings.status', 'hearings.type'])
            ->selectRaw('count(*) OVER () AS band_total')
            ->with(['legalCase:id,case_number,subject,lawyer_id', 'lawyer:id,name'])
            ->orderBy('hearings.scheduled_at')
            ->orderBy('hearings.id')
            ->limit(self::BAND_SHOWN)
            ->get();

        return [
            'total' => (int) ($rows->first()?->getAttribute('band_total') ?? 0),
            'items' => $rows->map(fn (Hearing $h) => [
                ...$this->moment($h->scheduled_at),
                'id'      => $h->id,
                'type'    => $h->type,
                'case'    => $h->legalCase ? [
                    'id'      => $h->legalCase->id,
                    'number'  => $h->legalCase->case_number,
                    'subject' => $h->legalCase->subject,
                    'canView' => $this->user->can('view', $h->legalCase),
                ] : null,
                'lawyer'  => $h->lawyer?->name,
                'can'     => ['addMinutes' => $this->user->can('addMinutes', $h)],
            ])->all(),
        ];
    }

    /**
     * The living sentence under the title — the viewer's whole schedule,
     * deliberately NOT filter-scoped: it answers «where does my calendar
     * stand», not «what did I filter».
     *
     * @return array<string, mixed>
     */
    public function summary(): array
    {
        $scheduled = HearingStatus::Scheduled->value;
        $cancelled = HearingStatus::Cancelled->value;
        $tomorrow  = $this->today->addDay();

        $row = $this->visible()->toBase()->selectRaw(
            'count(*) AS total, '
            .'count(*) FILTER (WHERE hearings.status = ? AND hearings.scheduled_at >= ? AND hearings.scheduled_at <= ?) AS upcoming, '
            .'count(*) FILTER (WHERE hearings.status = ? AND hearings.scheduled_at < ?) AS missed, '
            .'count(*) FILTER (WHERE hearings.status <> ? AND hearings.scheduled_at >= ? AND hearings.scheduled_at < ?) AS today, '
            .'min(hearings.scheduled_at) FILTER (WHERE hearings.status <> ? AND hearings.scheduled_at >= ? AND hearings.scheduled_at < ?) AS today_first, '
            .'count(*) FILTER (WHERE hearings.status <> ? AND hearings.scheduled_at >= ? AND hearings.scheduled_at < ?) AS tomorrow, '
            .'min(hearings.scheduled_at) FILTER (WHERE hearings.status <> ? AND hearings.scheduled_at >= ? AND hearings.scheduled_at < ?) AS tomorrow_first',
            [
                $scheduled, $this->now, $this->horizon(),
                $scheduled, $this->now,
                $cancelled, $this->today, $tomorrow,
                $cancelled, $this->today, $tomorrow,
                $cancelled, $tomorrow, $tomorrow->addDay(),
                $cancelled, $tomorrow, $tomorrow->addDay(),
            ],
        )->first();

        $next = $this->visible()
            ->where('hearings.status', $scheduled)
            ->where('hearings.scheduled_at', '>=', $this->now)
            ->with('court:id,name,city')
            ->orderBy('hearings.scheduled_at')
            ->first(['hearings.id', 'hearings.court_id', 'hearings.scheduled_at']);

        $at = fn ($v) => $v ? CarbonImmutable::parse($v)->format('H:i') : null;

        return [
            'own'      => $this->own,
            'total'    => (int) $row->total,
            'upcoming' => (int) $row->upcoming,
            'horizon'  => self::HORIZON_DAYS,
            'missed'   => (int) $row->missed,
            'today'    => ['count' => (int) $row->today, 'first' => $at($row->today_first)],
            'tomorrow' => ['count' => (int) $row->tomorrow, 'first' => $at($row->tomorrow_first)],
            'next'     => $next ? [...$this->moment($next->scheduled_at), 'city' => $next->court?->city] : null,
        ];
    }

    /**
     * The «المحامي» filter: whoever may record a sitting's minutes, and is
     * active — by permission, never by role name (LIT-11). Absent at scope `own`.
     *
     * @return list<array{id:string, name:string}>
     */
    public function lawyers(): array
    {
        if ($this->own) {
            return [];
        }

        return User::query()->withPermission('hearings.addMinutes')
            ->orderBy('name')
            ->get(['id', 'name'])
            ->map(fn (User $u) => ['id' => $u->id, 'name' => $u->name])
            ->all();
    }

    /** @return list<string> the cities the office's courts sit in */
    public function cities(): array
    {
        return Court::query()->whereNotNull('city')->where('city', '<>', '')
            ->distinct()->orderBy('city')->pluck('city')->all();
    }

    /* ── Query parts ─────────────────────────────────────────────────────── */

    /** Every hearing this user may see — nothing at all without `hearings.view`. */
    private function visible(): Builder
    {
        return Hearing::query()->visibleTo($this->user)
            ->when(! $this->sees, fn (Builder $q) => $q->whereRaw('1 = 0'));
    }

    /**
     * The search and the selects — everything but the tab and the period.
     *
     * @param  array<string, mixed>  $filters
     */
    private function scoped(array $filters): Builder
    {
        return $this->visible()
            ->when($filters['search'], function (Builder $q, string $term) {
                $like = '%'.str_replace(['\\', '%', '_'], ['\\\\', '\%', '\_'], $term).'%';
                // One closure — an ungrouped orWhere escapes visibleTo() and every
                // filter after it (SEC-01).
                $q->whereHas('legalCase', fn (Builder $c) => $c->where(fn (Builder $w) => $w
                    ->where('legal_cases.case_number', 'ilike', $like)
                    ->orWhere('legal_cases.subject', 'ilike', $like)
                    ->orWhereHas('client', fn (Builder $cl) => $cl
                        ->where('clients.name', 'ilike', $like)
                        ->orWhere('clients.company_name', 'ilike', $like))
                    ->orWhereHas('parties', fn (Builder $p) => $p->where('case_parties.name', 'ilike', $like))));
            })
            ->when($filters['type'], fn (Builder $q, string $v) => $q->where('hearings.type', $v))
            ->when($filters['lawyer_id'], fn (Builder $q, string $v) => $q->where('hearings.lawyer_id', $v))
            ->when($filters['mine'], fn (Builder $q) => $q->where('hearings.lawyer_id', $this->user->id))
            ->when($filters['city'], fn (Builder $q, string $v) => $q->whereIn('hearings.court_id', Court::query()->where('city', $v)->select('id')));
    }

    /**
     * The period a tab reads: the chosen `from`–`to` (whole days), or — for
     * «القادمة» only — now to thirty days ahead.
     *
     * @param  array<string, mixed>  $filters
     */
    private function period(Builder $query, array $filters, string $tab): Builder
    {
        if ($filters['from'] || $filters['to']) {
            return $query
                ->when($filters['from'], fn (Builder $q, string $d) => $q->where('hearings.scheduled_at', '>=', CarbonImmutable::parse($d)->startOfDay()))
                ->when($filters['to'], fn (Builder $q, string $d) => $q->where('hearings.scheduled_at', '<', CarbonImmutable::parse($d)->addDay()->startOfDay()));
        }

        return $tab === 'upcoming' ? $query->where('hearings.scheduled_at', '<=', $this->horizon()) : $query;
    }

    private function whereTab(Builder $query, string $tab): Builder
    {
        if ($tab === 'all') {
            return $query;
        }

        [$sql, $bindings] = $this->phaseCondition($tab);

        return $query->whereRaw($sql, $bindings);
    }

    /**
     * One phase = one SQL condition on the `hearings` row, with its bindings —
     * the SQL twin of Hearing::phaseAt(), so the rows and the counters agree.
     *
     * @return array{0:string, 1:list<mixed>}
     */
    private function phaseCondition(string $phase): array
    {
        return match ($phase) {
            'upcoming'  => ['hearings.status = ? AND hearings.scheduled_at >= ?', [HearingStatus::Scheduled->value, $this->now]],
            'missing'   => ['hearings.status = ? AND hearings.scheduled_at < ?', [HearingStatus::Scheduled->value, $this->now]],
            'held'      => ['hearings.status = ?', [HearingStatus::Completed->value]],
            'cancelled' => ['hearings.status = ?', [HearingStatus::Cancelled->value]],
        };
    }

    /**
     * The row's columns and relations. «أول جلسة» is computed: no earlier
     * sitting of the same case that was not cancelled — a fact about the case,
     * read whoever attended it.
     */
    private function loaded(Builder $query): Builder
    {
        return $query
            ->select([
                'hearings.id', 'hearings.case_id', 'hearings.lawyer_id', 'hearings.court_id', 'hearings.court_division',
                'hearings.type', 'hearings.scheduled_at', 'hearings.status', 'hearings.reminder_days', 'hearings.reminder_sent_at',
            ])
            ->selectRaw(
                'NOT EXISTS (SELECT 1 FROM hearings AS prior WHERE prior.case_id = hearings.case_id AND prior.status <> ? '
                .'AND (prior.scheduled_at < hearings.scheduled_at OR (prior.scheduled_at = hearings.scheduled_at AND prior.id < hearings.id))) AS is_first',
                [HearingStatus::Cancelled->value],
            )
            ->with([
                'legalCase:id,case_number,subject,client_id,client_role,status,lawyer_id',
                'legalCase.client:id,name,company_name,type',
                'legalCase.parties:id,case_id,name,role',
                'lawyer:id,name',
                'court:id,name,city',
                'minutes:id,hearing_id,result,court_decision',
            ]);
    }

    /** @return array<string, mixed> */
    private function row(Hearing $h): array
    {
        $phase = $h->phaseAt($this->now);
        $case  = $h->legalCase;
        $u     = $this->user;

        return [
            ...$this->moment($h->scheduled_at),
            'id'       => $h->id,
            'type'     => $h->type,
            'status'   => $h->status->value,
            'phase'    => $phase,
            'first'    => $phase !== 'cancelled' && (bool) $h->getAttribute('is_first'),
            'case'     => $case ? [
                'id'          => $case->id,
                'number'      => $case->case_number,
                'subject'     => $case->subject,
                'client_role' => $case->client_role,
                'client'      => $case->client ? CaseService::clientName($case->client) : null,
                'parties'     => $case->parties->map(fn ($p) => ['name' => $p->name, 'role' => $p->role])->values()->all(),
            ] : null,
            'court'    => $h->court ? CaseDocket::courtName($h->court) : null,
            'city'     => $h->court?->city,
            'division' => $h->court_division,
            'lawyer'   => $h->lawyer ? ['id' => $h->lawyer->id, 'name' => $h->lawyer->name] : null,
            'reminder' => $phase === 'upcoming' ? [
                'days' => (int) $h->reminder_days,
                'date' => $h->reminderAt()?->format('Y-m-d'),
                'sent' => $h->reminder_sent_at !== null,
            ] : null,
            'result'   => $h->minutes ? ['key' => $h->minutes->result, 'decision' => $h->minutes->court_decision] : null,
            'can'      => [
                'viewCase'    => $case !== null && $u->can('view', $case),
                'update'      => $phase !== 'cancelled' && $u->can('update', $h),
                'cancel'      => $phase === 'upcoming' && $h->minutes === null && $u->can('cancel', $h),
                'addMinutes'  => $phase === 'missing' && $u->can('addMinutes', $h),
                'editMinutes' => $phase === 'held' && $h->minutes !== null && $u->can('addMinutes', $h),
            ],
        ];
    }

    /* ── Helpers ─────────────────────────────────────────────────────────── */

    /** The end of the thirtieth day ahead. */
    private function horizon(): CarbonImmutable
    {
        return $this->today->addDays(self::HORIZON_DAYS)->endOfDay();
    }

    /** Sunday of the requested week; anything unusable falls back to this week. */
    private function weekStart(?string $week): CarbonImmutable
    {
        $day = $week ? CarbonImmutable::parse($week) : $this->today;

        return $day->startOfWeek(CarbonImmutable::SUNDAY);
    }

    /** @return array{date:string, time:string, days:int} */
    private function moment(mixed $value): array
    {
        $at = CarbonImmutable::parse($value);

        return [
            'date' => $at->format('Y-m-d'),
            'time' => $at->format('H:i'),
            'days' => (int) $this->today->diffInDays($at->startOfDay(), false),
        ];
    }

    /**
     * A `Y-m-d` day, or null. checkdate() rather than Carbon's parser: 2026-02-31
     * must not roll into March, and a five-digit year must not reach the query.
     */
    private function day(mixed $value): ?string
    {
        if (! is_string($value) || preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $value, $m) !== 1) {
            return null;
        }

        [$y, $mo, $d] = [(int) $m[1], (int) $m[2], (int) $m[3]];

        return checkdate($mo, $d, $y) && abs($y - (int) $this->today->format('Y')) <= 5 ? $value : null;
    }
}
