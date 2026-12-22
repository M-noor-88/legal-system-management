<?php

namespace App\Http\Controllers\Advisory;

use App\Domain\Advisory\Services\AdvisoryContractService;
use App\Enums\AdvisoryContractStage;
use App\Enums\ObligationStatus;
use App\Enums\ObligationType;
use App\Http\Controllers\Controller;
use App\Models\AdvisoryContract;
use App\Models\Client;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * The client company's own contracts (D-08) — the archive half of the advisory
 * unit, as opposed to the request screens, which are the work half.
 *
 * Note there is no destroy(): a contract anchors the history of every review
 * ever run against it, so it is archived, which is a stage (ق-8).
 */
class AdvisoryContractController extends Controller
{
    /** Sort keys the index toolbar may ask for. Anything else falls back to created_at. */
    private const SORTS = ['created_at', 'end_date', 'renewal_date', 'contract_number', 'title'];

    /** Page sizes offered by the pager. */
    private const PER_PAGE = [15, 25, 50];

    /** Expiry windows the toolbar offers, in days. */
    private const WINDOWS = ['30', '60', '90'];

    /** How near counts as "soon" for the stat strip. */
    private const SOON_DAYS = 30;

    /** How many reviews the detail page lists before linking out. */
    private const REVIEW_LIMIT = 25;

    public function __construct(private AdvisoryContractService $contracts) {}

    public function index(Request $request): Response
    {
        $this->authorize('viewAny', AdvisoryContract::class);

        $user    = $request->user();
        $filters = $this->readFilters($request);

        $rows = $this->ordered($this->scoped($user, $filters), $filters)
            ->with(['client:id,name,company_name,type'])
            // One correlated subquery, not a second round trip per row.
            ->withCount('requests')
            ->paginate($filters['per_page'])
            ->withQueryString()
            ->through(fn (AdvisoryContract $row) => $row->setAttribute('can', [
                'update'  => $user->can('update', $row),
                'archive' => $user->can('archive', $row) && ! $row->stage->isClosed(),
                // The same bound the service enforces — read from the enum in
                // both places, so the button can never be shown for a request
                // that would come back 422.
                'sign'    => $user->can('sign', $row) && $row->stage->acceptsSignature(),
            ]));

        return Inertia::render('Advisory/Contracts/Index', [
            'contracts'      => $rows,
            'filters'        => $filters,
            'clientFilter'   => $this->clientLabel($filters['client_id']),
            'stages'         => AdvisoryContractStage::options(),
            'stageCounts'    => $this->stageCounts($user, $filters),
            'stats'          => $this->stats($user),
            'windows'        => self::WINDOWS,
            'perPageOptions' => self::PER_PAGE,
            'canCreate'      => $user->can('create', AdvisoryContract::class),
        ]);
    }

    public function create(Request $request): Response
    {
        $this->authorize('create', AdvisoryContract::class);

        return Inertia::render('Advisory/Contracts/Create', [
            'clients'      => $this->companies(),
            'stageOptions' => AdvisoryContractStage::manualOptions(),
            'users'        => $this->staff(),
            'maxKb'        => AdvisoryContractService::MAX_KB,
            'prefill'      => ['client_id' => $this->queryClientId($request) ?? ''],
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $this->authorize('create', AdvisoryContract::class);

        $data = $request->validate($this->rules());

        $renewalOwner = $data['renewal_responsible_id'] ?? null;
        $wantsRenewal = (bool) ($data['create_renewal_obligation'] ?? false);
        unset($data['renewal_responsible_id'], $data['create_renewal_obligation'], $data['file']);

        $contract = $this->contracts->create($data);

        if ($request->hasFile('file')) {
            $this->contracts->storeFile($contract, $request->file('file'));
        }

        if ($wantsRenewal) {
            $this->contracts->ensureRenewalObligation($contract, $renewalOwner);
        }

        return redirect()->route('advisory.contracts.show', $contract)
            ->with('success', "تم تسجيل العقد {$contract->contract_number}");
    }

    public function show(Request $request, AdvisoryContract $contract): Response
    {
        $this->authorize('view', $contract);

        $user = $request->user();

        $contract->load(['client:id,name,company_name,type,portal_active']);

        return Inertia::render('Advisory/Contracts/Show', [
            'contract' => $contract,
            'file'     => AdvisoryContractService::filePayload(
                $contract,
                route('advisory.contracts.file.download', $contract),
            ),

            // IMMEDIATE, unlike every other detail screen in the module: the
            // review history is the reason this page exists (D-08), so putting
            // it behind a deferred tab would hide the answer to the question
            // that brought the reader here. It is also cheap — one query,
            // bounded, and a contract collects a handful of reviews over years.
            'reviews' => $contract->requests()
                ->visibleTo($user)
                ->with('assignee:id,name')
                ->limit(self::REVIEW_LIMIT)
                ->get(['id', 'request_number', 'subject', 'status', 'assigned_to', 'created_at', 'due_date']),

            'can' => [
                'update'        => $user->can('update', $contract),
                'archive'       => $user->can('archive', $contract) && ! $contract->stage->isClosed(),
                'manageFile'    => $user->can('manageFile', $contract),
                'createRequest' => $user->hasPermission('advisory.requests.create'),
                'viewCompany'   => $user->can('viewAdvisory', $contract->client),
            ],

            // Deferred: a reader who came for the history rarely scrolls to the
            // deadlines, and never to the audit trail.
            'obligations' => Inertia::defer(fn () => $contract->obligations()
                ->with('responsible:id,name')
                ->get(['id', 'advisory_contract_id', 'title', 'type', 'due_date', 'status', 'recurrence', 'responsible_user_id'])),
        ]);
    }

    public function edit(Request $request, AdvisoryContract $contract): Response
    {
        $this->authorize('update', $contract);

        return Inertia::render('Advisory/Contracts/Edit', [
            'contract'     => $contract->load('client:id,name,company_name,type'),
            'clients'      => $this->companies(),
            // The moves the edit form may make FROM this stage — on a computed
            // stage that is fewer than the three manual ones, and on
            // `under_review` none at all (the form then shows the stage read-only).
            'stageOptions' => AdvisoryContractService::manualTargetOptions($contract->stage),
            'users'        => $this->staff(),
            'maxKb'        => AdvisoryContractService::MAX_KB,
            'file'         => AdvisoryContractService::filePayload(
                $contract,
                route('advisory.contracts.file.download', $contract),
            ),
            'hasRenewalObligation' => $contract->obligations()
                ->where('type', ObligationType::ContractRenewal->value)
                ->whereIn('status', ObligationStatus::liveValues())
                ->exists(),
        ]);
    }

    public function update(Request $request, AdvisoryContract $contract): RedirectResponse
    {
        $this->authorize('update', $contract);

        $data = $request->validate($this->rules($contract));

        $renewalOwner = $data['renewal_responsible_id'] ?? null;
        $wantsRenewal = (bool) ($data['create_renewal_obligation'] ?? false);
        unset($data['renewal_responsible_id'], $data['create_renewal_obligation'], $data['file']);

        $contract = $this->contracts->update($contract, $data);

        if ($request->hasFile('file')) {
            $this->contracts->storeFile($contract, $request->file('file'));
        }

        if ($wantsRenewal) {
            $this->contracts->ensureRenewalObligation($contract, $renewalOwner);
        }

        return redirect()->route('advisory.contracts.show', $contract)
            ->with('success', "تم تحديث العقد {$contract->contract_number}");
    }

    public function archive(Request $request, AdvisoryContract $contract): RedirectResponse
    {
        $this->authorize('archive', $contract);

        $this->contracts->archive($contract);

        return back()->with('success', "تمت أرشفة العقد {$contract->contract_number}");
    }

    public function sign(Request $request, AdvisoryContract $contract): RedirectResponse
    {
        $this->authorize('sign', $contract);

        $this->contracts->sign($contract);

        return back()->with('success', "تم توقيع العقد {$contract->contract_number}");
    }

    public function storeFile(Request $request, AdvisoryContract $contract): RedirectResponse
    {
        $this->authorize('manageFile', $contract);

        $request->validate([
            'file' => ['required', 'file', 'mimes:'.AdvisoryContractService::MIMES, 'max:'.AdvisoryContractService::MAX_KB],
        ]);

        $this->contracts->storeFile($contract, $request->file('file'));

        return back()->with('success', 'تم رفع نسخة العقد');
    }

    public function destroyFile(Request $request, AdvisoryContract $contract): RedirectResponse
    {
        $this->authorize('manageFile', $contract);

        $this->contracts->deleteFile($contract);

        return back()->with('success', 'تم حذف نسخة العقد');
    }

    public function downloadFile(Request $request, AdvisoryContract $contract): StreamedResponse
    {
        $this->authorize('downloadFile', $contract);

        abort_if($contract->file_path === null, 404);

        // The `secure` disk is configured with 'throw' => false, so a missing
        // file would otherwise stream an empty 200 that looks like a corrupt
        // download rather than a missing one.
        abort_unless(
            Storage::disk(AdvisoryContractService::DISK)->exists($contract->file_path),
            404,
        );

        return Storage::disk(AdvisoryContractService::DISK)
            ->download($contract->file_path, $contract->file_name ?? 'contract');
    }

    /* ── Internals ─────────────────────────────────────────────────────────── */

    /** @return array<string, mixed> */
    private function rules(?AdvisoryContract $contract = null): array
    {
        return [
            // On update the company is fixed for life: the field may ride along
            // (the form echoes it) but the service refuses any other value.
            'client_id'    => $contract === null
                ? ['required', 'uuid', Rule::exists('clients', 'id')->where('type', 'company')]
                : ['sometimes', 'nullable', 'uuid'],
            'title'        => ['required', 'string', 'max:300'],
            // Nullable because a record created from a review starts unclassified
            // (D-08); required here because by the time the office is editing the
            // contract it knows, and leaving it blank forever is how the archive
            // stops being searchable.
            'type'         => ['required', Rule::exists('lookups', 'key')->where('group', 'advisory_contract_type')],
            'counterparty' => ['nullable', 'string', 'max:200'],
            // ⭐ Only the manual stages. `under_review`, `reviewed` and `expired`
            // are computed, and accepting one here would let a hand-built POST
            // assert something the next request transition or nightly sweep will
            // silently contradict.
            //
            // On UPDATE the field is optional and any stage value is accepted
            // HERE, because a computed value means "unchanged" — the edit form
            // echoes the stage it was shown, which the derivation may have moved
            // a moment later. Whether a different manual stage is a legal move
            // from the stage on the locked row is AdvisoryContractService::
            // update()'s decision (manualTargets()), never this list's.
            'stage'        => $contract === null
                ? ['required', Rule::in(AdvisoryContractStage::manualValues())]
                : ['sometimes', 'nullable', Rule::in(array_column(AdvisoryContractStage::cases(), 'value'))],
            'start_date'   => ['nullable', 'date'],
            'end_date'     => ['nullable', 'date', 'after_or_equal:start_date'],
            'renewal_date' => ['nullable', 'date', 'after:start_date'],
            // 0..180, not the 0..30 used for hearings and tasks: renewing a
            // contract takes negotiation, so a month's notice is the floor rather
            // than the ceiling.
            'reminder_days' => ['required', 'integer', 'min:0', 'max:180'],
            'notes'        => ['nullable', 'string'],
            'file'         => ['nullable', 'file', 'mimes:'.AdvisoryContractService::MIMES, 'max:'.AdvisoryContractService::MAX_KB],

            // The suggestion on the form, not a stored column.
            'create_renewal_obligation' => ['boolean'],
            'renewal_responsible_id'    => ['nullable', 'uuid', Rule::exists('users', 'id')->where('is_active', true)],
        ];
    }

    /**
     * Page-level totals. One query with conditional aggregates (§2.3), always
     * row-scoped so an adviser's figures describe their own companies.
     *
     * @return array<string, int>
     */
    private function stats(User $user): array
    {
        $today = today()->toDateString();
        $soon  = today()->addDays(self::SOON_DAYS)->toDateString();

        $row = AdvisoryContract::query()
            ->visibleTo($user)
            ->selectRaw(
                'count(*) as total,'
                .' count(*) filter (where stage = ? and end_date is not null'
                .'                  and end_date >= ? and end_date <= ?) as expiring,'
                .' count(*) filter (where stage <> ? and renewal_date is not null'
                .'                  and renewal_date >= ? and renewal_date <= ?) as renewing,'
                .' count(*) filter (where stage = ?) as expired',
                [
                    AdvisoryContractStage::Signed->value, $today, $soon,
                    AdvisoryContractStage::Archived->value, $today, $soon,
                    AdvisoryContractStage::Expired->value,
                ],
            )
            ->first();

        return [
            'total'    => (int) $row->total,
            'expiring' => (int) $row->expiring,
            'renewing' => (int) $row->renewing,
            'expired'  => (int) $row->expired,
        ];
    }

    /**
     * Counts per stage, with the stage filter itself excluded so each tab
     * reports its own size honestly.
     *
     * @param  array<string, mixed>  $filters
     * @return array<string, int>
     */
    private function stageCounts(User $user, array $filters): array
    {
        $rows = $this->scoped($user, $filters, 'stage')
            ->selectRaw('advisory_contracts.stage as stage, count(*) as aggregate')
            ->groupBy('advisory_contracts.stage')
            ->pluck('aggregate', 'stage');

        $counts = ['all' => (int) $rows->sum()];

        foreach (AdvisoryContractStage::cases() as $case) {
            $counts[$case->value] = (int) ($rows[$case->value] ?? 0);
        }

        return $counts;
    }

    /**
     * @param  array<string, mixed>  $filters
     * @param  string|null  $except  drop one filter so a facet can count itself
     */
    private function scoped(User $user, array $filters, ?string $except = null): Builder
    {
        $use = fn (string $key) => $except !== $key ? $filters[$key] : null;

        return AdvisoryContract::query()
            ->visibleTo($user)
            ->when($use('search'), function (Builder $q, string $term) {
                $like = '%'.str_replace(['\\', '%', '_'], ['\\\\', '\%', '\_'], $term).'%';
                $q->where(fn (Builder $w) => $w
                    ->where('advisory_contracts.contract_number', 'ilike', $like)
                    ->orWhere('advisory_contracts.title', 'ilike', $like)
                    ->orWhere('advisory_contracts.counterparty', 'ilike', $like)
                    ->orWhereHas('client', fn (Builder $c) => $c
                        ->where('name', 'ilike', $like)
                        ->orWhere('company_name', 'ilike', $like)));
            })
            ->when($use('stage'), fn (Builder $q, string $v) => $q->where('advisory_contracts.stage', $v))
            ->when($use('client_id'), fn (Builder $q, string $v) => $q->where('advisory_contracts.client_id', $v))
            ->when($use('type'), fn (Builder $q, string $v) => $q->where('advisory_contracts.type', $v))
            // Plain date comparisons, never whereDate(): a ::date cast on the
            // column stops PostgreSQL using the (end_date)/(renewal_date) index.
            ->when($use('window'), function (Builder $q, string $days) {
                $today = today()->toDateString();
                $until = today()->addDays((int) $days)->toDateString();

                $q->where(fn (Builder $w) => $w
                    ->whereBetween('advisory_contracts.end_date', [$today, $until])
                    ->orWhereBetween('advisory_contracts.renewal_date', [$today, $until]))
                    ->where('advisory_contracts.stage', '!=', AdvisoryContractStage::Archived->value);
            });
    }

    /** @param array<string, mixed> $filters */
    private function ordered(Builder $query, array $filters): Builder
    {
        $query->orderBy('advisory_contracts.'.$filters['sort'], $filters['dir']);

        // Stable tiebreaker — without it equal keys repeat or skip across pages.
        return $query->orderBy('advisory_contracts.id');
    }

    /** @return array<string, mixed> */
    private function readFilters(Request $request): array
    {
        $perPage = (int) $request->query('per_page', 25);

        return [
            'search'    => $this->text($request->query('search')),
            'stage'     => $this->oneOf($request->query('stage'), array_column(AdvisoryContractStage::cases(), 'value')),
            'client_id' => $this->uuid($request->query('client_id')),
            'type'      => $this->text($request->query('type')),
            'window'    => $this->oneOf($request->query('window'), self::WINDOWS),
            'sort'      => $this->oneOf($request->query('sort'), self::SORTS) ?? 'created_at',
            'dir'       => $request->query('dir') === 'asc' ? 'asc' : 'desc',
            'per_page'  => in_array($perPage, self::PER_PAGE, true) ? $perPage : 25,
        ];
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

    /**
     * A malformed uuid reaching a uuid column raises a PostgreSQL SYNTAX ERROR,
     * not an empty result — so it is validated before it gets near the query.
     */
    private function uuid(mixed $value): ?string
    {
        return is_string($value) && preg_match('/^[0-9a-f-]{36}$/i', $value) ? $value : null;
    }

    private function queryClientId(Request $request): ?string
    {
        return $this->uuid($request->query('client_id'));
    }

    private function clientLabel(?string $clientId): ?string
    {
        if (! $clientId) {
            return null;
        }

        $client = Client::whereKey($clientId)->first(['company_name', 'name']);

        return $client ? ($client->company_name ?: $client->name) : null;
    }

    /** Companies only — an individual has no legal file and no contracts (D-11). */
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
}
