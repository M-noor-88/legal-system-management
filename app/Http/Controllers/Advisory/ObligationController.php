<?php

namespace App\Http\Controllers\Advisory;

use App\Domain\Advisory\Services\ObligationService;
use App\Enums\ObligationRecurrence;
use App\Enums\ObligationStatus;
use App\Http\Controllers\Controller;
use App\Models\AdvisoryContract;
use App\Models\Client;
use App\Models\Obligation;
use App\Models\User;
use App\Rules\BelongsToClient;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Spatie\Activitylog\Models\Activity;

/**
 * Company obligations (D-13).
 *
 * The list is still the working screen — `?focus=` is how a reminder
 * notification points at one row, and the row carries the close action and the
 * edit link. show() exists alongside it for what a row cannot hold: the notes,
 * the reminder settings, the recurrence horizon, the contract it hangs off, and
 * the audit trail of who changed what.
 *
 * No destroy(), for the same reason as contracts and requests: an obligation
 * that turned out not to apply is cancelled, so the record of having tracked it
 * survives (ق-8).
 */
class ObligationController extends Controller
{
    private const SORTS = ['due_date', 'created_at', 'title', 'status'];

    private const PER_PAGE = [15, 25, 50];

    /** The date buckets the tab strip offers — this screen's real navigation. */
    private const BUCKETS = ['overdue', 'week', 'month', 'later', 'done'];

    public function __construct(private ObligationService $obligations) {}

    public function index(Request $request): Response
    {
        $this->authorize('viewAny', Obligation::class);

        $user    = $request->user();
        $filters = $this->readFilters($request);

        $rows = $this->ordered($this->scoped($user, $filters), $filters)
            ->with(['client:id,name,company_name,type', 'responsible:id,name', 'contract:id,contract_number,title'])
            ->paginate($filters['per_page'])
            ->withQueryString()
            ->through(fn (Obligation $row) => $row->setAttribute('can', [
                // `viewAny` opens the list, `view` opens one record, and a role
                // may hold the first without the second — so the row asks rather
                // than assuming, and links only where the answer is yes.
                'view'     => $user->can('view', $row),
                'update'   => $user->can('update', $row),
                'complete' => $user->can('complete', $row) && $row->status->isLive(),
                'cancel'   => $user->can('cancel', $row) && $row->status->isLive(),
            ]));

        return Inertia::render('Advisory/Obligations/Index', [
            'obligations'    => $rows,
            'filters'        => $filters,
            'clientFilter'   => $this->clientLabel($filters['client_id']),
            'bucketCounts'   => $this->bucketCounts($user, $filters),
            'stats'          => $this->stats($user),
            'recurrences'    => ObligationRecurrence::options(),
            'statuses'       => ObligationStatus::options(),
            'perPageOptions' => self::PER_PAGE,
            'canCreate'      => $user->can('create', Obligation::class),
        ]);
    }

    public function create(Request $request): Response
    {
        $this->authorize('create', Obligation::class);

        $clientId = $this->uuid($request->query('client_id')) ?? '';

        return Inertia::render('Advisory/Obligations/Create', [
            'clients'     => $this->companies(),
            'users'       => $this->staff(),
            'contracts'   => $this->contractsFor($clientId),
            'recurrences' => ObligationRecurrence::options(),
            'prefill'     => [
                'client_id'            => $clientId,
                'advisory_contract_id' => $this->uuid($request->query('advisory_contract_id')) ?? '',
            ],
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $this->authorize('create', Obligation::class);

        $data = $request->validate($this->rules($request));

        $obligation = $this->obligations->create($data);

        return redirect()->route('advisory.obligations.index', ['focus' => $obligation->id])
            ->with('success', "تم تسجيل الالتزام «{$obligation->title}»");
    }

    public function show(Request $request, Obligation $obligation): Response
    {
        $this->authorize('view', $obligation);

        $user = $request->user();

        $obligation->load([
            'client:id,name,company_name,type',
            'responsible:id,name',
            // `client_id` is not decoration: AdvisoryContractPolicy::view reads
            // it to decide legal-team membership, so a select without it would
            // deny the link to the very advisers who should have it.
            'contract:id,client_id,contract_number,title,stage,end_date',
        ]);

        return Inertia::render('Advisory/Obligations/Show', [
            'obligation' => $obligation,
            'activities' => $this->activities($obligation),
            'can' => [
                'update'       => $user->can('update', $obligation),
                'complete'     => $user->can('complete', $obligation) && $obligation->status->isLive(),
                'cancel'       => $user->can('cancel', $obligation) && $obligation->status->isLive(),
                'viewCompany'  => $obligation->client !== null && $user->can('viewAdvisory', $obligation->client),
                'viewContract' => $obligation->contract !== null && $user->can('view', $obligation->contract),
            ],
        ]);
    }

    public function edit(Request $request, Obligation $obligation): Response
    {
        $this->authorize('update', $obligation);

        return Inertia::render('Advisory/Obligations/Edit', [
            'obligation'  => $obligation->load(['client:id,name,company_name,type']),
            'clients'     => $this->companies(),
            'users'       => $this->staff(),
            'contracts'   => $this->contractsFor($this->uuid($request->query('client_id')) ?? $obligation->client_id),
            'recurrences' => ObligationRecurrence::options(),
        ]);
    }

    public function update(Request $request, Obligation $obligation): RedirectResponse
    {
        $this->authorize('update', $obligation);

        $data = $request->validate($this->rules($request));

        $this->obligations->update($obligation, $data);

        return redirect()->route('advisory.obligations.index', ['focus' => $obligation->id])
            ->with('success', "تم تحديث الالتزام «{$obligation->title}»");
    }

    public function complete(Request $request, Obligation $obligation): RedirectResponse
    {
        $this->authorize('complete', $obligation);

        $this->obligations->complete($obligation);

        // The message names the consequence, because generating next year's row
        // is the surprising half of closing a recurring obligation.
        $next = $obligation->recurrence->repeats()
            ? ' — وأُنشئت الدورة التالية تلقائياً'
            : '';

        return back()->with('success', "أُغلق الالتزام «{$obligation->title}»{$next}");
    }

    public function cancel(Request $request, Obligation $obligation): RedirectResponse
    {
        $this->authorize('cancel', $obligation);

        $this->obligations->cancel($obligation);

        return back()->with('success', "أُلغي الالتزام «{$obligation->title}»");
    }

    /* ── Internals ─────────────────────────────────────────────────────────── */

    /**
     * The audit trail behind one obligation, bounded — the same shape and the
     * same limit the request page uses, so both feeds render from one component.
     */
    private function activities(Obligation $obligation)
    {
        return Activity::query()
            ->where('subject_type', Obligation::class)
            ->where('subject_id', $obligation->id)
            ->with('causer:id,name')
            ->latest()
            ->limit(20)
            ->get()
            ->map(fn (Activity $a) => [
                'id'          => (string) $a->id,
                'description' => $a->description,
                'causer_name' => $a->causer?->name ?? 'النظام',
                'created_at'  => $a->created_at?->toISOString(),
            ]);
    }

    /** @return array<string, mixed> */
    private function rules(Request $request): array
    {
        $clientId = $request->input('client_id');

        return [
            'client_id'            => ['required', 'uuid', Rule::exists('clients', 'id')->where('type', 'company')],
            // The contract must be the SAME company's — `exists:` alone let an
            // obligation hang off another company's contract (principle 7). The
            // service re-checks with Ownership::assertSameClient().
            'advisory_contract_id' => ['nullable', 'uuid', new BelongsToClient('advisory_contracts', is_string($clientId) ? $clientId : null)],
            'responsible_user_id'  => ['nullable', 'uuid', Rule::exists('users', 'id')->where('is_active', true)],
            'title'                => ['required', 'string', 'max:300'],
            'type'                 => ['required', Rule::exists('lookups', 'key')->where('group', 'obligation_type')],
            'due_date'             => ['required', 'date'],
            'reminder_days'        => ['required', 'integer', 'min:0', 'max:90'],
            'recurrence'           => ['required', Rule::in(array_column(ObligationRecurrence::cases(), 'value'))],
            // Only meaningful alongside a recurrence; a horizon before the first
            // due date would mean "repeat, but never".
            'recurrence_until'     => ['nullable', 'date', 'after_or_equal:due_date'],
            'notes'                => ['nullable', 'string'],
        ];
    }

    /**
     * Page-level totals in one query (§2.3). `no_owner` is here for the same
     * reason D-04 gave unassigned requests their own figure: an obligation with
     * nobody responsible is invisible to every scope-'own' user, so somebody who
     * sees everything has to be shown it.
     *
     * @return array<string, int>
     */
    private function stats(User $user): array
    {
        $today   = today()->toDateString();
        $weekEnd = today()->addDays(7)->toDateString();
        $live    = ObligationStatus::liveValues();

        $row = Obligation::query()
            ->visibleTo($user)
            ->selectRaw(
                'count(*) filter (where status in (?, ?)) as live,'
                .' count(*) filter (where status in (?, ?) and due_date < ?) as overdue,'
                .' count(*) filter (where status in (?, ?) and due_date >= ? and due_date <= ?) as this_week,'
                .' count(*) filter (where status in (?, ?) and responsible_user_id is null) as no_owner',
                [
                    ...$live,
                    ...$live, $today,
                    ...$live, $today, $weekEnd,
                    ...$live,
                ],
            )
            ->first();

        return [
            'live'     => (int) $row->live,
            'overdue'  => (int) $row->overdue,
            'thisWeek' => (int) $row->this_week,
            'noOwner'  => (int) $row->no_owner,
        ];
    }

    /**
     * Counts for the date buckets, with the bucket filter itself excluded so
     * each tab reports its own size.
     *
     * @param  array<string, mixed>  $filters
     * @return array<string, int>
     */
    private function bucketCounts(User $user, array $filters): array
    {
        $base = fn () => $this->scoped($user, $filters, 'bucket');

        $today   = today()->toDateString();
        $weekEnd = today()->addDays(7)->toDateString();
        $monthEnd = today()->addDays(30)->toDateString();
        $live    = ObligationStatus::liveValues();

        $row = $base()
            ->selectRaw(
                'count(*) as all_rows,'
                .' count(*) filter (where status in (?, ?) and due_date < ?) as overdue,'
                .' count(*) filter (where status in (?, ?) and due_date >= ? and due_date <= ?) as week,'
                .' count(*) filter (where status in (?, ?) and due_date > ? and due_date <= ?) as month,'
                .' count(*) filter (where status in (?, ?) and due_date > ?) as later,'
                .' count(*) filter (where status not in (?, ?)) as done',
                [
                    ...$live, $today,
                    ...$live, $today, $weekEnd,
                    ...$live, $weekEnd, $monthEnd,
                    ...$live, $monthEnd,
                    ...$live,
                ],
            )
            ->first();

        return [
            'all'     => (int) $row->all_rows,
            'overdue' => (int) $row->overdue,
            'week'    => (int) $row->week,
            'month'   => (int) $row->month,
            'later'   => (int) $row->later,
            'done'    => (int) $row->done,
        ];
    }

    /**
     * @param  array<string, mixed>  $filters
     * @param  string|null  $except  drop one filter so a facet can count itself
     */
    private function scoped(User $user, array $filters, ?string $except = null): Builder
    {
        $use  = fn (string $key) => $except !== $key ? $filters[$key] : null;
        $live = ObligationStatus::liveValues();

        return Obligation::query()
            ->visibleTo($user)
            // `focus` wins over everything: it is how a reminder notification
            // lands on the row it is about, and a stale filter in the session
            // must not hide the thing the link exists to show.
            ->when($use('focus'), fn (Builder $q, string $id) => $q->whereKey($id))
            ->when($use('search'), function (Builder $q, string $term) {
                $like = '%'.str_replace(['\\', '%', '_'], ['\\\\', '\%', '\_'], $term).'%';
                $q->where(fn (Builder $w) => $w
                    ->where('obligations.title', 'ilike', $like)
                    ->orWhereHas('client', fn (Builder $c) => $c
                        ->where('name', 'ilike', $like)
                        ->orWhere('company_name', 'ilike', $like)));
            })
            ->when($use('client_id'), fn (Builder $q, string $v) => $q->where('obligations.client_id', $v))
            ->when($use('type'), fn (Builder $q, string $v) => $q->where('obligations.type', $v))
            ->when($use('responsible'), fn (Builder $q, string $v) => $v === 'none'
                ? $q->whereNull('obligations.responsible_user_id')
                : $q->where('obligations.responsible_user_id', $v))
            // Plain date comparisons, never whereDate(): the (due_date, status)
            // index is unusable once the column is wrapped in a cast.
            ->when($use('bucket'), fn (Builder $q, string $bucket) => match ($bucket) {
                'overdue' => $q->whereIn('obligations.status', $live)
                    ->where('obligations.due_date', '<', today()->toDateString()),
                'week'    => $q->whereIn('obligations.status', $live)
                    ->whereBetween('obligations.due_date', [today()->toDateString(), today()->addDays(7)->toDateString()]),
                'month'   => $q->whereIn('obligations.status', $live)
                    ->whereBetween('obligations.due_date', [today()->addDays(8)->toDateString(), today()->addDays(30)->toDateString()]),
                'later'   => $q->whereIn('obligations.status', $live)
                    ->where('obligations.due_date', '>', today()->addDays(30)->toDateString()),
                'done'    => $q->whereNotIn('obligations.status', $live),
            });
    }

    /** @param array<string, mixed> $filters */
    private function ordered(Builder $query, array $filters): Builder
    {
        $query->orderBy('obligations.'.$filters['sort'], $filters['dir']);

        return $query->orderBy('obligations.id');
    }

    /** @return array<string, mixed> */
    private function readFilters(Request $request): array
    {
        $perPage = (int) $request->query('per_page', 25);

        return [
            'search'      => $this->text($request->query('search')),
            'bucket'      => $this->oneOf($request->query('bucket'), self::BUCKETS),
            'client_id'   => $this->uuid($request->query('client_id')),
            'type'        => $this->text($request->query('type')),
            'responsible' => $this->responsible($request->query('responsible')),
            'focus'       => $this->uuid($request->query('focus')),
            'sort'        => $this->oneOf($request->query('sort'), self::SORTS) ?? 'due_date',
            'dir'         => $request->query('dir') === 'desc' ? 'desc' : 'asc',
            'per_page'    => in_array($perPage, self::PER_PAGE, true) ? $perPage : 25,
        ];
    }

    /** Either a user id or the literal 'none' for "nobody is responsible". */
    private function responsible(mixed $value): ?string
    {
        if ($value === 'none') {
            return 'none';
        }

        return $this->uuid($value);
    }

    private function text(mixed $value): ?string
    {
        return is_string($value) && trim($value) !== '' ? trim($value) : null;
    }

    /** @param array<int, string> $allowed */
    private function oneOf(mixed $value, array $allowed): ?string
    {
        return is_string($value) && in_array($value, $allowed, true) ? $value : null;
    }

    private function uuid(mixed $value): ?string
    {
        return is_string($value) && preg_match('/^[0-9a-f-]{36}$/i', $value) ? $value : null;
    }

    private function clientLabel(?string $clientId): ?string
    {
        if (! $clientId) {
            return null;
        }

        $client = Client::whereKey($clientId)->first(['company_name', 'name']);

        return $client ? ($client->company_name ?: $client->name) : null;
    }

    private function companies(): Collection
    {
        return Client::query()
            ->companies()
            ->select('id', 'name', 'company_name', 'type')
            ->orderBy('company_name')
            ->get();
    }

    private function staff(): Collection
    {
        return User::query()
            ->where('is_active', true)
            ->select('id', 'name')
            ->orderBy('name')
            ->get();
    }

    /** Contracts of ONE company — never all of them, same reasoning as contactsFor(). */
    private function contractsFor(string $clientId): Collection
    {
        if ($clientId === '') {
            return new Collection();
        }

        return AdvisoryContract::query()
            ->where('client_id', $clientId)
            ->select('id', 'contract_number', 'title')
            ->orderBy('contract_number')
            ->get();
    }
}
