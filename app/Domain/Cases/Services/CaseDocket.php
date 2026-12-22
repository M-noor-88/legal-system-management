<?php

declare(strict_types=1);

namespace App\Domain\Cases\Services;

use App\Support\Http\ListFilters;
use App\Enums\CaseStatus;
use App\Enums\HearingStatus;
use App\Enums\LegalRequestStatus;
use App\Models\Court;
use App\Models\Hearing;
use App\Models\LegalCase;
use App\Models\LegalRequest;
use App\Models\User;
use App\Support\Features;
use Carbon\CarbonImmutable;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * `/cases` — the court docket, computed for one user.
 *
 * A row reads like a line of a court roll: number · subject · «X ضد Y» · court
 * and division · when the next sitting is · what the last one decided. Three
 * rules hold for every figure:
 *
 *  1. **Everything goes through `visibleTo()`** — the cases themselves, and every
 *     hearing-derived column through `Hearing::visibleTo()` as well. A user who
 *     holds no `cases.view` sees nothing at all: `visibleTo()` filters nothing
 *     for a user WITHOUT the permission, so it is closed explicitly here.
 *  2. **A column exists only for a user who may see its records** — no
 *     `hearings.view`, no hearing columns, chips or «الأولوية» sort.
 *  3. **Each quick chip is one SQL condition** (`quickCondition()`), read by
 *     the filter and by its counter alike.
 */
final class CaseDocket
{
    public const LENSES = ['active', 'closed', 'all', 'suspended'];

    public const SORTS = ['priority', 'recent', 'number'];

    public const QUICK = ['minutes', 'week', 'nosched', 'advisory'];

    public const PER_PAGE = [25, 50, 100];

    /** «النشطة»: CaseService writes `active`; a legacy `new` row is just as open. */
    public const ACTIVE = [CaseStatus::New, CaseStatus::Active];

    /** «المغلقة»: `closed`, and the legacy `completed`. */
    public const CLOSED = [CaseStatus::Closed, CaseStatus::Completed];

    private readonly bool $sees;

    private readonly bool $own;

    private readonly bool $hearings;

    private readonly bool $advisory;

    private readonly CarbonImmutable $now;

    private readonly CarbonImmutable $today;

    public function __construct(private readonly User $user)
    {
        $scope          = $user->permissionScope('cases.view');
        $this->sees     = $scope !== null;
        $this->own      = $scope === 'own';
        $this->hearings = $this->sees && $user->permissionScope('hearings.view') !== null;
        $this->advisory = Features::enabled('advisory');
        $this->now      = CarbonImmutable::now();
        $this->today    = $this->now->startOfDay();
    }

    /** @return array{own:bool, hearings:bool, advisory:bool} */
    public function access(): array
    {
        return ['own' => $this->own, 'hearings' => $this->hearings, 'advisory' => $this->advisory];
    }

    /* ── Filters ─────────────────────────────────────────────────────────── */

    /**
     * The screen state, normalised and clamped. Everything round-trips through
     * the URL, so a pasted link reproduces the screen; an id that is not one is
     * dropped before it reaches a uuid column, where PostgreSQL answers with a 500.
     *
     * @return array<string, mixed>
     */
    public function readFilters(Request $request): array
    {
        $perPage = (int) $request->query('per_page', 25);
        $mine    = ! $this->own && $request->query('mine') === '1';

        return [
            'status'    => ListFilters::oneOf($request->query('status'), self::LENSES) ?? 'active',
            'search'    => ListFilters::text($request->query('search'), 100),
            'type'      => ListFilters::text($request->query('type'), 50),
            // Meaningless at scope `own` — every visible row is already theirs.
            'lawyer_id' => $this->own || $mine ? null : ListFilters::uuid($request->query('lawyer_id')),
            'court_id'  => ListFilters::smallintId($request->query('court_id')),
            'client_id' => ListFilters::uuid($request->query('client_id')),
            'quick'     => ListFilters::oneOf($request->query('quick'), $this->quickKeys()),
            'mine'      => $mine ? '1' : null,
            'sort'      => ListFilters::oneOf($request->query('sort'), $this->sorts()) ?? $this->sorts()[0],
            'per_page'  => in_array($perPage, self::PER_PAGE, true) ? $perPage : 25,
        ];
    }

    /** @return list<string> «الأولوية» needs the hearing columns. */
    public function sorts(): array
    {
        return array_values(array_filter(self::SORTS, fn (string $s) => $s !== 'priority' || $this->hearings));
    }

    /** @return list<string> */
    public function quickKeys(): array
    {
        return array_values(array_filter(self::QUICK, fn (string $q) => match ($q) {
            'advisory' => $this->advisory,
            default    => $this->hearings,
        }));
    }

    /* ── The page ────────────────────────────────────────────────────────── */

    /** @param  array<string, mixed>  $filters */
    public function rows(array $filters): LengthAwarePaginator
    {
        $query = $this->scoped($filters)
            ->select([
                'legal_cases.id', 'legal_cases.case_number', 'legal_cases.subject', 'legal_cases.type',
                'legal_cases.client_role', 'legal_cases.status', 'legal_cases.outcome', 'legal_cases.closing_note',
                'legal_cases.client_id', 'legal_cases.lawyer_id', 'legal_cases.court_id', 'legal_cases.court_division',
                'legal_cases.filed_at', 'legal_cases.closed_at', 'legal_cases.created_at',
            ])
            ->with(['client:id,name,company_name,type', 'lawyer:id,name', 'court:id,name,city', 'parties:id,case_id,name,role']);

        if ($this->hearings) {
            $query
                ->selectSub($this->scheduled()->where('hearings.scheduled_at', '>=', $this->now)->selectRaw('min(hearings.scheduled_at)'), 'next_hearing_at')
                // The OLDEST sitting still waiting for its minutes — the most overdue.
                ->selectSub($this->scheduled()->where('hearings.scheduled_at', '<', $this->now)->selectRaw('min(hearings.scheduled_at)'), 'missed_hearing_at');
        }

        if ($this->advisory) {
            $query->withExists('sourceRequest');
        }

        $page = $this->ordered($query, $filters['sort'])->paginate($filters['per_page'])->withQueryString();

        $ids       = collect($page->items())->pluck('id')->all();
        $scheduled = $this->hearings && $ids ? $this->scheduledFor($ids) : collect();
        $held      = $this->hearings && $ids ? $this->lastHeldFor($ids) : collect();

        return $page->through(fn (LegalCase $c) => $this->row(
            $c,
            $scheduled->get($c->id, new Collection()),
            $held->get($c->id),
        ));
    }

    /**
     * Lens counts, honest under the other active filters.
     *
     * @param  array<string, mixed>  $filters
     * @return array{active:int, closed:int, suspended:int, all:int}
     */
    public function statusCounts(array $filters): array
    {
        $active = $this->values(self::ACTIVE);
        $closed = $this->values(self::CLOSED);

        $row = $this->scoped($filters, 'status')->toBase()
            ->selectRaw(
                'count(*) AS "all", count(*) FILTER (WHERE legal_cases.status IN (?, ?)) AS active, '
                .'count(*) FILTER (WHERE legal_cases.status IN (?, ?)) AS closed, '
                .'count(*) FILTER (WHERE legal_cases.status = ?) AS suspended',
                [...$active, ...$closed, CaseStatus::Suspended->value],
            )
            ->first();

        return [
            'active'    => (int) $row->active,
            'closed'    => (int) $row->closed,
            'suspended' => (int) $row->suspended,
            'all'       => (int) $row->all,
        ];
    }

    /**
     * What each quick chip WOULD hold under the other active filters — one pass,
     * one FILTER clause per chip, each the chip's own condition.
     *
     * @param  array<string, mixed>  $filters
     * @return array<string, int>
     */
    public function quickCounts(array $filters): array
    {
        $keys = $this->quickKeys();
        if ($keys === []) {
            return [];
        }

        $parts    = [];
        $bindings = [];

        foreach ($keys as $key) {
            [$sql, $b] = $this->quickCondition($key);
            $parts[]   = "count(*) FILTER (WHERE {$sql}) AS \"{$key}\"";
            array_push($bindings, ...$b);
        }

        $row = $this->scoped($filters, 'quick')->toBase()->selectRaw(implode(', ', $parts), $bindings)->first();

        return collect($keys)->mapWithKeys(fn (string $k) => [$k => (int) $row->{$k}])->all();
    }

    /**
     * The living sentence under the title — the viewer's whole docket, deliberately
     * NOT filter-scoped: it answers "where does my work stand", not "what did I
     * filter". At scope `own` it is the viewer's own cases.
     *
     * @return array<string, mixed>
     */
    public function summary(): array
    {
        $row = $this->visible()->toBase()
            ->selectRaw('count(*) AS total, count(*) FILTER (WHERE legal_cases.status IN (?, ?)) AS active', $this->values(self::ACTIVE))
            ->first();

        $summary = [
            'total'  => (int) $row->total,
            'active' => (int) $row->active,
            'own'    => $this->own,
            'next'   => null,
            'missed' => null,
        ];

        if (! $this->hearings) {
            return $summary;
        }

        $scheduled = fn () => Hearing::query()->visibleTo($this->user)
            ->where('hearings.status', HearingStatus::Scheduled->value)
            ->whereIn('hearings.case_id', $this->visible()->select('legal_cases.id'));

        $summary['missed'] = $scheduled()->where('hearings.scheduled_at', '<', $this->now)->count();

        $next = $scheduled()
            ->where('hearings.scheduled_at', '>=', $this->now)
            ->whereIn('hearings.case_id', $this->visible()->whereIn('legal_cases.status', $this->values(self::ACTIVE))->select('legal_cases.id'))
            ->select(['hearings.id', 'hearings.case_id', 'hearings.scheduled_at'])
            ->addSelect(['case_number' => LegalCase::query()->select('case_number')->whereColumn('legal_cases.id', 'hearings.case_id')])
            ->orderBy('hearings.scheduled_at')
            ->first();

        if ($next) {
            $summary['next'] = [
                ...$this->moment($next->scheduled_at),
                'caseId' => $next->case_id,
                'number' => $next->getAttribute('case_number'),
            ];
        }

        return $summary;
    }

    /**
     * The «المحامي المسؤول» filter: whoever may update cases, and is active —
     * by permission, never by role name (LIT-11). Absent at scope `own`.
     *
     * @return list<array{id:string, name:string}>
     */
    public function lawyers(): array
    {
        if ($this->own) {
            return [];
        }

        return User::query()->withPermission('cases.update')
            ->orderBy('name')
            ->get(['id', 'name'])
            ->map(fn (User $u) => ['id' => $u->id, 'name' => $u->name])
            ->all();
    }

    /** @return list<array{id:int, name:string}> */
    public function courts(): array
    {
        return Court::query()->orderBy('city')->orderBy('name')->get(['id', 'name', 'city'])
            ->map(fn (Court $c) => ['id' => $c->id, 'name' => self::courtName($c)])
            ->all();
    }

    /* ── Query parts ─────────────────────────────────────────────────────── */

    /** Every case this user may see — nothing at all without `cases.view`. */
    private function visible(): Builder
    {
        return LegalCase::query()->visibleTo($this->user)
            ->when(! $this->sees, fn (Builder $q) => $q->whereRaw('1 = 0'));
    }

    /**
     * The filtered case query. `$except` drops one filter so a facet can count
     * itself honestly — the lens tabs show what each tab WOULD contain.
     *
     * @param  array<string, mixed>  $filters
     */
    private function scoped(array $filters, ?string $except = null): Builder
    {
        $use = fn (string $key) => $except !== $key ? $filters[$key] : null;

        return $this->visible()
            ->when($use('search'), function (Builder $q, string $term) {
                $like = '%'.str_replace(['\\', '%', '_'], ['\\\\', '\%', '\_'], $term).'%';
                // One closure — an ungrouped orWhere escapes visibleTo() and every
                // filter after it (SEC-01).
                $q->where(fn (Builder $w) => $w
                    ->where('legal_cases.case_number', 'ilike', $like)
                    ->orWhere('legal_cases.najiz_case_number', 'ilike', $like)
                    ->orWhere('legal_cases.subject', 'ilike', $like)
                    ->orWhereHas('client', fn (Builder $c) => $c
                        ->where('clients.name', 'ilike', $like)
                        ->orWhere('clients.company_name', 'ilike', $like))
                    ->orWhereHas('parties', fn (Builder $p) => $p->where('case_parties.name', 'ilike', $like)));
            })
            ->when($use('status'), fn (Builder $q, string $lens) => match ($lens) {
                'active'    => $q->whereIn('legal_cases.status', $this->values(self::ACTIVE)),
                'closed'    => $q->whereIn('legal_cases.status', $this->values(self::CLOSED)),
                'suspended' => $q->where('legal_cases.status', CaseStatus::Suspended->value),
                default     => $q,
            })
            ->when($use('type'), fn (Builder $q, string $v) => $q->where('legal_cases.type', $v))
            ->when($use('lawyer_id'), fn (Builder $q, string $v) => $q->where('legal_cases.lawyer_id', $v))
            ->when($use('mine'), fn (Builder $q) => $q->where('legal_cases.lawyer_id', $this->user->id))
            ->when($use('court_id'), fn (Builder $q, int $v) => $q->where('legal_cases.court_id', $v))
            ->when($use('client_id'), fn (Builder $q, string $v) => $q->where('legal_cases.client_id', $v))
            ->when($use('quick'), function (Builder $q, string $key) {
                [$sql, $bindings] = $this->quickCondition($key);
                $q->whereRaw($sql, $bindings);
            });
    }

    /**
     * One chip = one SQL condition on the `legal_cases` row, returned with its
     * bindings so the filter and the counter can never drift apart.
     *
     * @return array{0:string, 1:list<mixed>}
     */
    private function quickCondition(string $key): array
    {
        $sub = match ($key) {
            'minutes'  => $this->scheduled()->where('hearings.scheduled_at', '<', $this->now),
            'week'     => $this->scheduled()
                ->where('hearings.scheduled_at', '>=', $this->now)
                ->where('hearings.scheduled_at', '<=', $this->today->addDays(7)->endOfDay()),
            'nosched'  => $this->scheduled()->where('hearings.scheduled_at', '>=', $this->now),
            'advisory' => LegalRequest::query()
                ->whereColumn('legal_requests.case_id', 'legal_cases.id')
                ->where('legal_requests.status', LegalRequestStatus::Converted->value),
        };

        $sub = $sub->selectRaw('1')->toBase();

        // «نشطة بلا جلسة مجدولة»: open, and nothing ahead on the calendar — a
        // sitting still waiting for its minutes does not count as scheduled.
        if ($key === 'nosched') {
            return [
                '(legal_cases.status IN (?, ?) AND NOT EXISTS ('.$sub->toSql().'))',
                [...$this->values(self::ACTIVE), ...$sub->getBindings()],
            ];
        }

        return ['EXISTS ('.$sub->toSql().')', $sub->getBindings()];
    }

    /** Scheduled hearings this user may see, correlated on the outer `legal_cases` row. */
    private function scheduled(): Builder
    {
        return Hearing::query()->visibleTo($this->user)
            ->where('hearings.status', HearingStatus::Scheduled->value)
            ->whereColumn('hearings.case_id', 'legal_cases.id');
    }

    private function ordered(Builder $query, string $sort): Builder
    {
        match ($sort) {
            // What waits for minutes first (most overdue first), then the nearest
            // sitting; a case with nothing on the calendar sinks to the end.
            'priority' => $query->orderByRaw('missed_hearing_at ASC NULLS LAST')
                ->orderByRaw('next_hearing_at ASC NULLS LAST')
                ->orderByRaw('legal_cases.filed_at DESC NULLS LAST'),
            'number'   => $query->orderBy('legal_cases.case_number'),
            default    => $query->orderByRaw('legal_cases.filed_at DESC NULLS LAST')->orderByDesc('legal_cases.created_at'),
        };

        // Stable tiebreaker — equal keys must not repeat or skip rows across pages.
        return $query->orderBy('legal_cases.id');
    }

    /**
     * The page's scheduled hearings — upcoming and overdue — in one query,
     * grouped by case.
     *
     * @param  list<string>  $ids
     * @return \Illuminate\Support\Collection<string, Collection<int, Hearing>>
     */
    private function scheduledFor(array $ids): \Illuminate\Support\Collection
    {
        return Hearing::query()->visibleTo($this->user)
            ->whereIn('case_id', $ids)
            ->where('status', HearingStatus::Scheduled->value)
            ->orderBy('scheduled_at')
            ->get(['id', 'case_id', 'lawyer_id', 'type', 'scheduled_at', 'status'])
            ->groupBy('case_id');
    }

    /**
     * The last HELD sitting of each case on the page, with its minutes — one row
     * per case (`DISTINCT ON`), however long the case's history.
     *
     * @param  list<string>  $ids
     * @return \Illuminate\Support\Collection<string, Hearing>
     */
    private function lastHeldFor(array $ids): \Illuminate\Support\Collection
    {
        return Hearing::query()->visibleTo($this->user)
            ->whereIn('case_id', $ids)
            ->where('status', HearingStatus::Completed->value)
            ->select(DB::raw('DISTINCT ON (hearings.case_id) hearings.id, hearings.case_id, hearings.scheduled_at'))
            ->orderBy('hearings.case_id')
            ->orderByDesc('hearings.scheduled_at')
            ->with('minutes:id,hearing_id,result,court_decision,next_action')
            ->get()
            ->keyBy('case_id');
    }

    /**
     * @param  Collection<int, Hearing>  $scheduled
     * @return array<string, mixed>
     */
    private function row(LegalCase $c, Collection $scheduled, ?Hearing $held): array
    {
        $open   = in_array($c->status, self::ACTIVE, true) || $c->status === CaseStatus::Suspended;
        $past   = $scheduled->filter(fn (Hearing $h) => $h->scheduled_at->lt($this->now));
        $missed = $past->first();
        $next   = $scheduled->first(fn (Hearing $h) => $h->scheduled_at->gte($this->now));

        return [
            'id'          => $c->id,
            'number'      => $c->case_number,
            'subject'     => $c->subject,
            'type'        => $c->type,
            'client_role' => $c->client_role,
            'status'      => $c->status->value,
            'outcome'     => $c->outcome?->value,
            'closingNote' => $c->closing_note,
            'filed'       => $c->filed_at?->format('Y-m-d'),
            'closed'      => $c->closed_at?->format('Y-m-d'),
            'client'      => $c->client ? [
                'id'   => $c->client->id,
                'name' => CaseService::clientName($c->client),
                'type' => $c->client->type,
            ] : null,
            'lawyer'      => $c->lawyer ? ['id' => $c->lawyer->id, 'name' => $c->lawyer->name] : null,
            'court'       => $c->court ? self::courtName($c->court) : null,
            'division'    => $c->court_division,
            'parties'     => $c->parties->map(fn ($p) => ['name' => $p->name, 'role' => $p->role])->values()->all(),
            'origin'      => $this->advisory && (bool) $c->getAttribute('source_request_exists'),
            'hearings'    => $this->hearings ? [
                'next'   => $next ? [
                    'id'   => $next->id,
                    ...$this->moment($next->scheduled_at),
                    'type' => $next->type,
                ] : null,
                'missed' => $missed ? [
                    'id'    => $missed->id,
                    ...$this->moment($missed->scheduled_at),
                    'count' => $past->count(),
                    'can'   => ['addMinutes' => $open && $this->user->can('addMinutes', $missed)],
                ] : null,
                'last'   => $held ? [
                    'id'         => $held->id,
                    'date'       => $held->scheduled_at->format('Y-m-d'),
                    'result'     => $held->minutes?->result,
                    'decision'   => $held->minutes?->court_decision,
                    'nextAction' => $held->minutes?->next_action,
                ] : null,
            ] : null,
            'can'         => ['update' => $open && $this->user->can('update', $c)],
        ];
    }

    /* ── Helpers ─────────────────────────────────────────────────────────── */

    /** «المحكمة العامة · الرياض» */
    public static function courtName(Court $court): string
    {
        return $court->city ? "{$court->name} · {$court->city}" : $court->name;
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

    /** @param  list<\BackedEnum>  $cases @return list<string> */
    private function values(array $cases): array
    {
        return array_map(fn (\BackedEnum $c) => (string) $c->value, $cases);
    }
}
