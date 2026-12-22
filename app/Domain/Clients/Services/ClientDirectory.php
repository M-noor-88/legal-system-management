<?php

declare(strict_types=1);

namespace App\Domain\Clients\Services;

use App\Support\Http\ListFilters;
use App\Domain\Finance\Queries\UnpaidInvoices;
use App\Enums\CaseOutcome;
use App\Enums\CaseStatus;
use App\Enums\ClientStatus;
use App\Enums\HearingStatus;
use App\Enums\SaudiCity;
use App\Models\Client;
use App\Models\Hearing;
use App\Models\LegalCase;
use App\Models\User;
use App\Support\Features;
use Carbon\CarbonImmutable;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Query\Builder as QueryBuilder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * `/clients` — the directory of people and organisations, computed for one user.
 *
 * Three rules hold for every figure the list shows:
 *
 *  1. **Derived columns go through the records' own `visibleTo()`.** A client is
 *     visible to every holder of `clients.viewAny`, but the number of its cases
 *     and the date of its next hearing are facts about CASES — a user whose case
 *     scope is `own` must not learn how busy a colleague's client is.
 *  2. **A figure exists only for a user who may see its records.** No
 *     `cases.view` → no case column; no `hearings.view` → no hearing column; no
 *     office-wide finance → no balance key in the payload at all. `visibleTo()`
 *     applies no filter to a user WITHOUT the permission, so skipping that
 *     check would fail open.
 *  3. **Each quick chip is one condition, written once** (`quickCondition()`),
 *     and both the filter and its counter read that one definition.
 */
final class ClientDirectory
{
    public const SORTS = ['recent', 'name', 'next_hearing', 'balance'];

    public const QUICK = ['active', 'soon', 'overdue', 'portal', 'suspended'];

    public const PER_PAGE = [25, 50, 100];

    public const TYPES = ['company', 'individual'];

    public const OPEN_CASES = [CaseStatus::New, CaseStatus::Active, CaseStatus::Suspended];

    public const CLOSED_CASES = [CaseStatus::Closed, CaseStatus::Completed];

    /**
     * How a client is named on screen — a company by its trade name, a person by
     * their name. The same rule as DashboardService::clientName().
     */
    public const DISPLAY_NAME_SQL = "CASE WHEN clients.type = 'company' AND COALESCE(clients.company_name, '') <> '' THEN clients.company_name ELSE clients.name END";

    private readonly bool $cases;

    private readonly bool $hearings;

    private readonly bool $finance;

    private readonly CarbonImmutable $now;

    private readonly CarbonImmutable $today;

    public function __construct(private readonly User $user)
    {
        $this->cases    = $user->permissionScope('cases.view') !== null;
        $this->hearings = $this->cases && $user->permissionScope('hearings.view') !== null;
        $this->finance  = UnpaidInvoices::visibleTo($user);
        $this->now      = CarbonImmutable::now();
        $this->today    = $this->now->startOfDay();
    }

    /** @return array{cases:bool, hearings:bool, finance:bool} */
    public function access(): array
    {
        return ['cases' => $this->cases, 'hearings' => $this->hearings, 'finance' => $this->finance];
    }

    /* ── Filters ─────────────────────────────────────────────────────────── */

    /**
     * The screen state, normalised and clamped. Everything round-trips through
     * the URL, so a pasted link reproduces the screen. A chip or sort whose
     * column this user cannot see is dropped, never half-applied.
     *
     * @return array<string, mixed>
     */
    public function readFilters(Request $request): array
    {
        $perPage = (int) $request->query('per_page', 25);
        $sort    = ListFilters::oneOf($request->query('sort'), $this->sorts()) ?? 'recent';

        return [
            'search'   => ListFilters::text($request->query('search'), 200),
            'type'     => ListFilters::oneOf($request->query('type'), self::TYPES),
            'status'   => ListFilters::oneOf($request->query('status'), array_column(ClientStatus::cases(), 'value')),
            'city'     => ListFilters::oneOf($request->query('city'), array_column(SaudiCity::cases(), 'value')),
            'quick'    => ListFilters::oneOf($request->query('quick'), $this->quickKeys()),
            'sort'     => $sort,
            'per_page' => in_array($perPage, self::PER_PAGE, true) ? $perPage : 25,
        ];
    }

    /** @return list<string> the sorts this user's columns support */
    public function sorts(): array
    {
        return array_values(array_filter(self::SORTS, fn (string $s) => match ($s) {
            'next_hearing' => $this->hearings,
            'balance'      => $this->finance,
            default        => true,
        }));
    }

    /** @return list<string> the quick chips this user's columns support */
    public function quickKeys(): array
    {
        return array_values(array_filter(self::QUICK, fn (string $q) => match ($q) {
            'active'  => $this->cases,
            'soon'    => $this->hearings,
            'overdue' => $this->finance,
            default   => true,
        }));
    }

    /* ── The page ────────────────────────────────────────────────────────── */

    /** @param  array<string, mixed>  $filters */
    public function rows(array $filters): LengthAwarePaginator
    {
        $query = $this->scoped($filters)->select([
            'clients.id', 'clients.type', 'clients.name', 'clients.company_name',
            'clients.authorized_person', 'clients.phone', 'clients.email', 'clients.city',
            'clients.status', 'clients.portal_active', 'clients.created_at',
        ]);

        if ($this->cases) {
            $open   = $this->values(self::OPEN_CASES);
            $closed = $this->values(self::CLOSED_CASES);

            $query
                ->selectSub($this->clientCases()->whereIn('legal_cases.status', $open)->selectRaw('count(*)'), 'active_cases')
                ->selectSub($this->clientCases()->whereIn('legal_cases.status', $closed)->selectRaw('count(*)'), 'closed_cases')
                ->selectSub($this->clientCases()->whereIn('legal_cases.status', $closed)
                    ->orderByDesc('legal_cases.closed_at')->orderByDesc('legal_cases.created_at')
                    ->limit(1)->select('legal_cases.outcome'), 'last_outcome');
        }

        if ($this->hearings) {
            $query
                ->selectSub($this->clientHearings()->where('hearings.scheduled_at', '>=', $this->now)
                    ->selectRaw('min(hearings.scheduled_at)'), 'next_hearing_at')
                ->selectSub($this->clientHearings()->where('hearings.scheduled_at', '<', $this->now)
                    ->selectRaw('count(*)'), 'missed_hearings');
        }

        if ($this->finance) {
            $today = $this->today->toDateString();

            $balances = DB::query()->fromSub(UnpaidInvoices::query(), 'u')
                ->where('u.remaining', '>', 0)
                ->groupBy('u.client_id')
                ->selectRaw(
                    'u.client_id, SUM(u.remaining) AS balance, '
                    .'COALESCE(SUM(u.remaining) FILTER (WHERE u.due_at < ?), 0) AS overdue, '
                    .'MIN(u.due_at) FILTER (WHERE u.due_at < ?) AS oldest_overdue, '
                    .'MIN(u.due_at) FILTER (WHERE u.due_at >= ?) AS next_due, '
                    .'BOOL_OR(u.remaining < u.total) AS partial',
                    [$today, $today, $today],
                );

            $query->leftJoinSub($balances, 'bal', 'bal.client_id', '=', 'clients.id')
                ->addSelect(['bal.balance', 'bal.overdue', 'bal.oldest_overdue', 'bal.next_due', 'bal.partial']);
        }

        $legalFile = $this->legalFileGate();

        return $this->ordered($query, $filters['sort'])
            ->paginate($filters['per_page'])
            ->withQueryString()
            ->through(fn (Client $c) => $this->row($c, $legalFile));
    }

    /**
     * Type tab counts, honest under the other active filters.
     *
     * @param  array<string, mixed>  $filters
     * @return array{all:int, company:int, individual:int}
     */
    public function typeCounts(array $filters): array
    {
        $rows = $this->scoped($filters, 'type')->toBase()
            ->selectRaw('clients.type AS type, count(*) AS aggregate')
            ->groupBy('clients.type')
            ->pluck('aggregate', 'type');

        return [
            'all'        => (int) $rows->sum(),
            'company'    => (int) ($rows['company'] ?? 0),
            'individual' => (int) ($rows['individual'] ?? 0),
        ];
    }

    /**
     * What each quick chip WOULD hold under the other active filters — one pass
     * with a FILTER clause per chip, each clause the chip's own condition.
     *
     * @param  array<string, mixed>  $filters
     * @return array<string, int>
     */
    public function quickCounts(array $filters): array
    {
        $parts    = [];
        $bindings = [];

        foreach ($this->quickKeys() as $key) {
            [$sql, $b] = $this->quickCondition($key);
            $parts[]   = "count(*) FILTER (WHERE {$sql}) AS \"{$key}\"";
            array_push($bindings, ...$b);
        }

        $row = $this->scoped($filters, 'quick')->toBase()->selectRaw(implode(', ', $parts), $bindings)->first();

        return collect($this->quickKeys())->mapWithKeys(fn (string $k) => [$k => (int) $row->{$k}])->all();
    }

    /**
     * The living sentence under the title — office-wide, deliberately NOT
     * filter-scoped: it answers "who are our clients", not "what did I filter".
     *
     * @return array<string, mixed>
     */
    public function summary(): array
    {
        $select   = "count(*) AS total, count(*) FILTER (WHERE clients.type = 'company') AS companies, "
            ."count(*) FILTER (WHERE clients.type = 'individual') AS individuals";
        $bindings = [];

        if ($this->cases) {
            [$sql, $bindings] = $this->quickCondition('active');
            $select .= ", count(*) FILTER (WHERE {$sql}) AS with_active";
        }

        $row = Client::query()->toBase()->selectRaw($select, $bindings)->first();

        $summary = [
            'total'       => (int) $row->total,
            'companies'   => (int) $row->companies,
            'individuals' => (int) $row->individuals,
            'withActive'  => $this->cases ? (int) $row->with_active : null,
        ];

        if ($this->finance) {
            $today = $this->today->toDateString();

            $money = DB::query()->fromSub(UnpaidInvoices::query(), 'u')
                ->where('u.remaining', '>', 0)
                ->selectRaw(
                    'COALESCE(SUM(u.remaining), 0) AS outstanding, COUNT(DISTINCT u.client_id) AS clients, '
                    .'COALESCE(SUM(u.remaining) FILTER (WHERE u.due_at < ?), 0) AS overdue',
                    [$today],
                )
                ->first();

            $summary['finance'] = [
                'outstanding' => round((float) $money->outstanding, 2),
                'clients'     => (int) $money->clients,
                'overdue'     => round((float) $money->overdue, 2),
            ];
        }

        return $summary;
    }

    /* ── Query parts ─────────────────────────────────────────────────────── */

    /**
     * The filtered client query. `$except` drops one filter so a facet can count
     * itself honestly — the type tabs show what each tab WOULD contain.
     *
     * @param  array<string, mixed>  $filters
     */
    private function scoped(array $filters, ?string $except = null): Builder
    {
        $use = fn (string $key) => $except !== $key ? $filters[$key] : null;

        return Client::query()
            ->when($use('search'), function (Builder $q, string $term) {
                $like = '%'.str_replace(['\\', '%', '_'], ['\\\\', '\%', '\_'], $term).'%';
                // One closure — an ungrouped orWhere would escape every other
                // filter on the page (DATA-08).
                $q->where(fn (Builder $w) => $w
                    ->where('clients.name', 'ilike', $like)
                    ->orWhere('clients.company_name', 'ilike', $like)
                    ->orWhere('clients.commercial_reg', 'ilike', $like)
                    ->orWhere('clients.tax_number', 'ilike', $like)
                    ->orWhere('clients.national_id', 'ilike', $like)
                    ->orWhere('clients.phone', 'ilike', $like)
                    ->orWhere('clients.email', 'ilike', $like));
            })
            ->when($use('type'), fn (Builder $q, string $v) => $q->where('clients.type', $v))
            ->when($use('status'), fn (Builder $q, string $v) => $q->where('clients.status', $v))
            ->when($use('city'), fn (Builder $q, string $v) => $q->where('clients.city', $v))
            ->when($use('quick'), function (Builder $q, string $key) {
                [$sql, $bindings] = $this->quickCondition($key);
                $q->whereRaw($sql, $bindings);
            });
    }

    /**
     * One chip = one SQL condition on the `clients` row, returned with its
     * bindings so the filter and the counter can never drift apart.
     *
     * @return array{0:string, 1:list<mixed>}
     */
    private function quickCondition(string $key): array
    {
        $sub = match ($key) {
            'active' => $this->clientCases()->whereIn('legal_cases.status', $this->values(self::OPEN_CASES))
                ->selectRaw('1')->toBase(),
            'soon' => $this->clientHearings()
                ->where('hearings.scheduled_at', '>=', $this->now)
                ->where('hearings.scheduled_at', '<=', $this->today->addDays(7)->endOfDay())
                ->selectRaw('1')->toBase(),
            'overdue' => DB::query()->fromSub(UnpaidInvoices::query(), 'u')
                ->where('u.remaining', '>', 0)
                ->where('u.due_at', '<', $this->today->toDateString())
                ->select('u.client_id'),
            default => null,
        };

        return match ($key) {
            'active', 'soon' => ['EXISTS ('.$sub->toSql().')', $sub->getBindings()],
            'overdue'        => ['clients.id IN ('.$sub->toSql().')', $sub->getBindings()],
            // The portal is open only when both gates agree — an account AND a
            // relationship that allows it (ClientStatus::allowsPortalLogin).
            'portal'         => ['(clients.portal_active = true AND clients.status <> ?)', [ClientStatus::Suspended->value]],
            'suspended'      => ['clients.status = ?', [ClientStatus::Suspended->value]],
        };
    }

    /** The client's cases this user may see — correlated on the outer `clients` row. */
    private function clientCases(): Builder
    {
        return LegalCase::query()->visibleTo($this->user)->whereColumn('legal_cases.client_id', 'clients.id');
    }

    /** Scheduled hearings this user may see, on the client's cases this user may see. */
    private function clientHearings(): Builder
    {
        return Hearing::query()->visibleTo($this->user)
            ->where('hearings.status', HearingStatus::Scheduled->value)
            ->whereIn('hearings.case_id', $this->clientCases()->select('legal_cases.id'));
    }

    private function ordered(Builder $query, string $sort): Builder
    {
        match ($sort) {
            'name'         => $query->orderByRaw(self::DISPLAY_NAME_SQL.' ASC'),
            'next_hearing' => $query->orderByRaw('next_hearing_at ASC NULLS LAST'),
            'balance'      => $query->orderByRaw('bal.balance DESC NULLS LAST'),
            default        => $query->orderByDesc('clients.created_at'),
        };

        // Stable tiebreaker — equal keys must not repeat or skip rows across pages.
        return $query->orderBy('clients.id');
    }

    /**
     * Whether a company's legal file may be opened from the row: the module is
     * on and the user holds `advisory.companies.view` — at `own`, only for the
     * companies whose legal team they sit on (memoised, one query at most).
     *
     * @return \Closure(Client): bool
     */
    private function legalFileGate(): \Closure
    {
        if (! Features::enabled('advisory') || ! $this->user->hasPermission('advisory.companies.view')) {
            return fn () => false;
        }

        if ($this->user->permissionScope('advisory.companies.view') !== 'own') {
            return fn (Client $c) => $c->type === 'company';
        }

        $ids = $this->user->legalTeamClientIds();

        return fn (Client $c) => $c->type === 'company' && in_array($c->id, $ids, true);
    }

    /** @return array<string, mixed> */
    private function row(Client $c, \Closure $legalFile): array
    {
        $status = $c->status instanceof ClientStatus ? $c->status : ClientStatus::from((string) $c->status);

        $row = [
            'id'                => $c->id,
            'type'              => $c->type,
            'name'              => $c->type === 'company' && $c->company_name ? $c->company_name : $c->name,
            'authorized_person' => $c->type === 'company' ? $c->authorized_person : null,
            'city'              => SaudiCity::tryFrom((string) $c->city)?->label() ?? $c->city,
            'phone'             => $c->phone,
            'email'             => $c->email,
            'status'            => $status->value,
            'portal'            => (bool) $c->portal_active && $status->allowsPortalLogin(),
            'since'             => $c->created_at?->format('Y-m-d'),
            'cases'             => $this->cases ? [
                'active'  => (int) $c->getAttribute('active_cases'),
                'closed'  => (int) $c->getAttribute('closed_cases'),
                'outcome' => CaseOutcome::tryFrom((string) $c->getAttribute('last_outcome'))?->label(),
            ] : null,
            'hearings'          => $this->hearings ? [
                'next'   => $this->moment($c->getAttribute('next_hearing_at')),
                'missed' => (int) $c->getAttribute('missed_hearings'),
            ] : null,
            'can'               => ['legalFile' => $legalFile($c)],
        ];

        // Absent — not null — without office-wide finance: the key itself would
        // tell a viewer which rows owe something.
        if ($this->finance) {
            $balance = (float) $c->getAttribute('balance');

            $row['balance'] = $balance > 0 ? [
                'total'         => round($balance, 2),
                'overdue'       => round((float) $c->getAttribute('overdue'), 2),
                'overdueDays'   => $c->getAttribute('oldest_overdue') ? $this->days((string) $c->getAttribute('oldest_overdue')) : null,
                'nextDueDays'   => $c->getAttribute('next_due') ? $this->days((string) $c->getAttribute('next_due')) : null,
                'partial'       => (bool) $c->getAttribute('partial'),
            ] : null;
        }

        return $row;
    }

    /** @return array{date:string, time:string, days:int}|null */
    private function moment(mixed $value): ?array
    {
        if (! $value) {
            return null;
        }

        $at = CarbonImmutable::parse((string) $value);

        return ['date' => $at->format('Y-m-d'), 'time' => $at->format('H:i'), 'days' => $this->days($at->format('Y-m-d'))];
    }

    /** Whole days between today and a date: negative in the past. */
    private function days(string $date): int
    {
        return (int) $this->today->diffInDays(CarbonImmutable::parse(substr($date, 0, 10)), false);
    }

    /** @param  list<\BackedEnum>  $cases @return list<string> */
    private function values(array $cases): array
    {
        return array_map(fn (\BackedEnum $c) => (string) $c->value, $cases);
    }
}
