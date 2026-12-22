<?php

namespace App\Http\Controllers\Advisory;

use App\Enums\AdvisoryContractStage;
use App\Enums\ObligationStatus;
use App\Enums\SaudiCity;
use App\Http\Controllers\Controller;
use App\Models\AdvisoryContract;
use App\Models\Client;
use App\Models\Document;
use App\Models\LegalCase;
use App\Models\LegalRequest;
use App\Models\Obligation;
use App\Models\RequestAttachment;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

/**
 * The corporate LEGAL file — a different reading of a `clients` row from the
 * administrative one at /clients/{id} (D-11 forbids a second company entity).
 *
 * This is the first screen in the codebase to use Inertia::defer(). Seven tabs
 * loaded eagerly would be a 15-query page; here the first paint carries the
 * masthead and its summary only, and the tabs arrive in two follow-up requests
 * grouped by weight (rule 2.2).
 */
class AdvisoryCompanyController extends Controller
{
    /** Sort keys the index toolbar may ask for. Anything else falls back to company_name. */
    private const SORTS = ['company_name', 'created_at', 'open_requests_count', 'last_request_at'];

    /** Page sizes offered by the pager. */
    private const PER_PAGE = [15, 25, 50];

    /** Risk facets the index may filter on. */
    private const RISKS = ['no_team', 'no_contacts', 'overdue'];

    /** Request statuses that are no longer outstanding work. */
    private const CLOSED_REQUEST_STATUSES = ['completed', 'converted', 'cancelled'];

    /** How many rows each deferred tab previews before linking out. */
    private const TAB_PREVIEW_LIMIT = 15;

    /** How near an end date counts as "expiring soon" on the company file. */
    private const EXPIRY_SOON_DAYS = 30;

    public function index(Request $request): Response
    {
        $this->authorize('viewAnyAdvisory', Client::class);

        $user    = $request->user();
        $filters = $this->readFilters($request);

        $companies = $this->ordered($this->scoped($user, $filters), $filters)
            // Five correlated subqueries INSIDE the page query — the risk
            // indicators cost zero extra round trips and do not grow with rows.
            ->withCount([
                'contacts',
                'legalTeam',
                // Through the request scope, like the company file's badges: a
                // count of requests the viewer cannot open is itself a leak.
                'legalRequests as open_requests_count' => fn (Builder $q) => $q
                    ->visibleTo($user)
                    ->whereNotIn('status', self::CLOSED_REQUEST_STATUSES),
                'legalRequests as overdue_requests_count' => fn (Builder $q) => $q
                    ->visibleTo($user)
                    ->whereNotIn('status', self::CLOSED_REQUEST_STATUSES)
                    ->whereNotNull('due_date')
                    ->where('due_date', '<', today()->toDateString()),
            ])
            ->withMax(['legalRequests as last_request_at' => fn (Builder $q) => $q->visibleTo($user)], 'created_at')
            // Only the primary representative is needed in the list; loading
            // every contact of every company would be the payload this screen
            // exists to make unnecessary.
            ->with(['contacts' => fn ($q) => $q
                ->where('is_primary', true)
                ->select('id', 'client_id', 'name', 'position')])
            ->paginate($filters['per_page'])
            ->withQueryString()
            ->through(fn (Client $company) => $company->setAttribute('can', [
                'manage' => $user->can('manageAdvisory', $company),
            ]));

        return Inertia::render('Advisory/Companies/Index', [
            'companies'      => $companies,
            'filters'        => $filters,
            'cities'         => SaudiCity::options(),
            'stats'          => $this->stats($user),
            'perPageOptions' => self::PER_PAGE,
            'canCreate'      => $user->can('create', Client::class),
        ]);
    }

    public function show(Request $request, Client $company): Response
    {
        // 404 before 403: an individual client has no legal file at all, and
        // saying "forbidden" would imply one exists.
        abort_unless($company->type === 'company', 404);

        $this->authorize('viewAdvisory', $company);

        $user = $request->user();

        return Inertia::render('Advisory/Companies/Show', [
            // ── Immediate: everything the masthead and its banners need ──
            'company' => $company->only([
                'id', 'name', 'company_name', 'type', 'commercial_reg', 'tax_number',
                'authorized_person', 'phone', 'email', 'city', 'status', 'notes',
                'portal_active', 'created_at',
            ]),
            'cityLabel' => SaudiCity::tryFrom($company->city)?->label() ?? $company->city,
            'summary'   => $this->summary($company, $user),
            'can'       => [
                'manage'        => $user->can('manageAdvisory', $company),
                'createRequest' => $user->hasPermission('advisory.requests.create'),
                'viewAdmin'     => $user->can('view', $company),
                // The advisory report, pre-filtered to this company (S7).
                'viewReport'    => $user->hasPermission('advisory.reports'),
            ],

            // ── Deferred, default group: light, and needed to act ──
            'contacts' => Inertia::defer(fn () => $company->contacts()
                ->orderByDesc('is_primary')
                ->orderBy('name')
                ->get(['id', 'client_id', 'name', 'position', 'phone', 'email', 'is_primary'])),

            'team' => Inertia::defer(fn () => $company->legalTeam()
                ->with('user:id,name,role')
                ->orderBy('created_at')
                ->get(['id', 'client_id', 'user_id', 'role_in_team', 'created_at'])),

            'assignableUsers' => Inertia::defer(fn () => $user->can('manageAdvisory', $company)
                ? User::where('is_active', true)->orderBy('name')->get(['id', 'name'])
                : new Collection()),

            // ── Deferred, 'tabs' group: heavier, read-only ──
            'requests' => Inertia::defer(fn () => LegalRequest::query()
                ->visibleTo($user)
                ->where('client_id', $company->id)
                ->with(['assignee:id,name'])
                ->latest()
                ->limit(self::TAB_PREVIEW_LIMIT)
                ->get(['id', 'request_number', 'subject', 'type', 'priority', 'status', 'assigned_to', 'due_date']),
                'tabs'),

            // Every file the company has, from all three places one can live.
            'documents' => Inertia::defer(fn () => $this->documentFeed($company, $user), 'tabs'),

            // ── S6: the two tabs that carried a «قريباً» chip until now ──
            // Same 'tabs' group as the two above, so activating them adds no
            // extra round trip — they ride the follow-up request that was
            // already being made.
            'contracts' => Inertia::defer(fn () => AdvisoryContract::query()
                ->visibleTo($user)
                ->where('client_id', $company->id)
                ->withCount('requests')
                ->orderByRaw('end_date is null, end_date asc')
                ->limit(self::TAB_PREVIEW_LIMIT)
                ->get(['id', 'contract_number', 'title', 'type', 'counterparty', 'stage', 'end_date', 'renewal_date']),
                'tabs'),

            'obligations' => Inertia::defer(fn () => Obligation::query()
                ->visibleTo($user)
                ->where('client_id', $company->id)
                ->with('responsible:id,name')
                ->orderBy('due_date')
                ->limit(self::TAB_PREVIEW_LIMIT)
                ->get(['id', 'client_id', 'title', 'type', 'due_date', 'status', 'recurrence', 'responsible_user_id']),
                'tabs'),
        ]);
    }

    /* ── Internals ─────────────────────────────────────────────────────────── */

    /**
     * The one-row roll-up behind the masthead banners and the overview tab.
     * Conditional aggregates over correlated subqueries — one query, and it
     * stays one however many facets get added.
     *
     * @return array<string, int>
     */
    /**
     * Every document belonging to this company, from the three places one can live:
     * a case, a legal request, or the contract record itself.
     *
     * ## Why three queries and not one UNION
     *
     * §2.3 ("one query, not four") targets a stats bar scanning the SAME table
     * four times. This is three different tables with three DIFFERENT authorization
     * rules, each already written and tested as an Eloquent scope. A hand-rolled
     * UNION would mean restating those rules in raw SQL — and a duplicated
     * authorization rule is the first thing to drift. Reuse wins here; the cost is
     * two extra queries on a tab that is deferred and capped at 15 rows.
     *
     * ## The scope asymmetry, stated rather than hidden
     *
     * The page's own gate is legal-team membership, but the three sources disagree
     * about what 'own' means: contracts follow the legal team (aligned), request
     * attachments follow the request's scope (its ASSIGNEE or the company's legal
     * team — aligned since the request scope was widened), and case documents
     * follow the case's LAWYER. So a team member can legitimately see a company's
     * contracts and request files and none of its case documents. That is the
     * existing policy working — the empty state explains it.
     *
     * `file_path` never crosses the wire (same contract as RequestAttachmentService::payload).
     *
     * @return list<array<string, mixed>>
     */
    private function documentFeed(Client $company, User $user): array
    {
        $limit = self::TAB_PREVIEW_LIMIT;

        // ── Case documents ── visibleTo() carries the case-lawyer scope. The join
        // replaces with('case') — same data, one query instead of two.
        // `created_at` MUST be qualified: with the join it is ambiguous and
        // PostgreSQL refuses the statement outright.
        $cases = Document::query()
            ->visibleTo($user)
            ->join('legal_cases', 'legal_cases.id', '=', 'documents.case_id')
            ->where('legal_cases.client_id', $company->id)
            ->orderByDesc('documents.created_at')
            ->limit($limit)
            ->get([
                'documents.id', 'documents.name', 'documents.file_type',
                'documents.file_size', 'documents.created_at',
                'legal_cases.id as ref_id', 'legal_cases.case_number as ref_label',
            ])
            ->map(fn ($d) => [
                'key'          => "case:{$d->id}",
                'source'       => 'case',
                'name'         => $d->name,
                'file_type'    => $d->file_type,
                'file_size'    => (int) $d->file_size,
                'is_internal'  => null,
                'created_at'   => $d->created_at?->toISOString(),
                'ref_label'    => $d->ref_label,
                'ref_href'     => "/cases/{$d->ref_id}",
                'download_url' => "/documents/{$d->id}/download",
            ]);

        // ── Request attachments ── the table has no visibleTo of its own, so the
        // scope comes from the REQUEST via a subquery. Reusing the scope rather
        // than restating `assigned_to = me` is the whole point: one owner for the
        // rule. The join is only for the request number on the label.
        $attachments = RequestAttachment::query()
            ->join('legal_requests', 'legal_requests.id', '=', 'request_attachments.legal_request_id')
            ->whereIn(
                'request_attachments.legal_request_id',
                LegalRequest::query()->visibleTo($user)->where('client_id', $company->id)->select('id'),
            )
            ->orderByDesc('request_attachments.created_at')
            ->limit($limit)
            ->get([
                'request_attachments.id', 'request_attachments.name',
                'request_attachments.file_type', 'request_attachments.file_size',
                'request_attachments.is_internal', 'request_attachments.created_at',
                'legal_requests.id as ref_id', 'legal_requests.request_number as ref_label',
            ])
            ->map(fn ($a) => [
                'key'          => "request:{$a->id}",
                'source'       => 'request',
                'name'         => $a->name,
                'file_type'    => $a->file_type,
                'file_size'    => (int) $a->file_size,
                // This is an OFFICE screen, so internal drafts belong here — but
                // marked, so nobody mistakes one for something the client has seen.
                'is_internal'  => (bool) $a->is_internal,
                'created_at'   => $a->created_at?->toISOString(),
                'ref_label'    => $a->ref_label,
                'ref_href'     => "/advisory/requests/{$a->ref_id}",
                'download_url' => "/advisory/requests/{$a->ref_id}/attachments/{$a->id}/download",
            ]);

        // ── Contract copies ── one file per contract, and only when there is one.
        $contracts = AdvisoryContract::query()
            ->visibleTo($user)
            ->where('client_id', $company->id)
            ->whereNotNull('file_path')
            ->orderByDesc('created_at')
            ->limit($limit)
            ->get(['id', 'contract_number', 'title', 'file_name', 'file_size', 'created_at'])
            ->map(fn ($c) => [
                'key'          => "contract:{$c->id}",
                'source'       => 'contract',
                'name'         => $c->file_name ?: $c->title,
                // advisory_contracts has no file_type column — derive it so the row
                // reads like the other two.
                'file_type'    => $this->extensionOf($c->file_name),
                'file_size'    => (int) $c->file_size,
                'is_internal'  => null,
                'created_at'   => $c->created_at?->toISOString(),
                'ref_label'    => $c->contract_number,
                'ref_href'     => "/advisory/contracts/{$c->id}",
                'download_url' => "/advisory/contracts/{$c->id}/file/download",
            ]);

        return $cases->concat($attachments)->concat($contracts)
            ->sortByDesc('created_at')
            ->take($limit)
            ->values()
            ->all();
    }

    /** `عقد التوريد.pdf` → `pdf`. Null when the name carries no extension. */
    private function extensionOf(?string $fileName): ?string
    {
        if ($fileName === null || ! str_contains($fileName, '.')) {
            return null;
        }

        $extension = mb_strtolower(pathinfo($fileName, PATHINFO_EXTENSION));

        return $extension === '' ? null : $extension;
    }

    /**
     * Every figure here is a badge or a banner over a list, so each is counted
     * through the SAME scope as the list it heads (`visibleTo($user)` on
     * requests, cases, documents, contracts and obligations). A badge reading 12
     * over a tab that lists 3 tells the viewer the other nine exist — the count
     * itself is the leak. Representatives and the team are unscoped because
     * their tabs are too.
     *
     * Still ONE query: each scoped count is a correlated sub-select built from
     * the model's own scope (never restated in raw SQL), and the query builder
     * carries their bindings in order.
     */
    private function summary(Client $company, User $user): array
    {
        $closed = self::CLOSED_REQUEST_STATUSES;
        $today  = today()->toDateString();
        $soon   = today()->addDays(self::EXPIRY_SOON_DAYS)->toDateString();
        $live   = ObligationStatus::liveValues();

        $count = fn (Builder $q) => $q->select(DB::raw('count(*)'));

        $requests = fn () => LegalRequest::query()->visibleTo($user)
            ->whereColumn('legal_requests.client_id', 'clients.id');

        $contracts = fn () => AdvisoryContract::query()->visibleTo($user)
            ->whereColumn('advisory_contracts.client_id', 'clients.id');

        $obligations = fn () => Obligation::query()->visibleTo($user)
            ->whereColumn('obligations.client_id', 'clients.id')
            ->whereIn('obligations.status', $live);

        $row = Client::query()
            ->whereKey($company->id)
            ->select('clients.id')
            ->selectSub($count($requests()), 'requests_total')
            ->selectSub($count($requests()->whereNotIn('legal_requests.status', $closed)), 'requests_open')
            ->selectSub($count($requests()
                ->whereNotIn('legal_requests.status', $closed)
                ->whereNotNull('legal_requests.due_date')
                ->where('legal_requests.due_date', '<', $today)), 'requests_overdue')
            ->selectSub($count($requests()
                ->whereNull('legal_requests.assigned_to')
                ->whereNotIn('legal_requests.status', $closed)), 'requests_unassigned')
            ->selectSub($count(LegalCase::query()->visibleTo($user)
                ->whereColumn('legal_cases.client_id', 'clients.id')), 'cases_total')
            ->selectRaw('(select count(*) from client_contacts ct where ct.client_id = clients.id) as contacts_total')
            ->selectRaw('(select count(*) from client_legal_team t where t.client_id = clients.id) as team_total')
            // The documents tab's three sources, each through its own scope —
            // exactly as documentFeed() reads them.
            ->selectSub($count(Document::query()->visibleTo($user)
                ->whereHas('case', fn (Builder $c) => $c->whereColumn('legal_cases.client_id', 'clients.id'))),
                'documents_cases')
            ->selectSub($count(RequestAttachment::query()
                ->whereIn('request_attachments.legal_request_id', $requests()->select('legal_requests.id'))),
                'documents_requests')
            ->selectSub($count($contracts()->whereNotNull('advisory_contracts.file_path')), 'documents_contracts')
            ->selectSub($count($contracts()
                ->where('advisory_contracts.stage', '<>', AdvisoryContractStage::Archived->value)), 'contracts_total')
            ->selectSub($count($contracts()
                ->where('advisory_contracts.stage', AdvisoryContractStage::Signed->value)
                ->whereNotNull('advisory_contracts.end_date')
                ->where('advisory_contracts.end_date', '>=', $today)
                ->where('advisory_contracts.end_date', '<=', $soon)), 'contracts_expiring')
            ->selectSub($count($obligations()), 'obligations_open')
            ->selectSub($count($obligations()->where('obligations.due_date', '<', $today)), 'obligations_overdue')
            ->first();

        return [
            'requestsTotal'       => (int) $row->requests_total,
            'requestsOpen'        => (int) $row->requests_open,
            'requestsOverdue'     => (int) $row->requests_overdue,
            'requestsUnassigned'  => (int) $row->requests_unassigned,
            'casesTotal'          => (int) $row->cases_total,
            'contactsTotal'       => (int) $row->contacts_total,
            'teamTotal'           => (int) $row->team_total,
            'documentsTotal'      => (int) $row->documents_cases
                + (int) $row->documents_requests
                + (int) $row->documents_contracts,
            'contractsTotal'      => (int) $row->contracts_total,
            'contractsExpiring'   => (int) $row->contracts_expiring,
            'obligationsTotal'    => (int) $row->obligations_open,
            'obligationsOverdue'  => (int) $row->obligations_overdue,
        ];
    }

    /**
     * Page-level totals — deliberately NOT filter-scoped, but always row-scoped:
     * an adviser's figures describe their own companies, not the firm's.
     *
     * @return array<string, int>
     */
    private function stats(User $user): array
    {
        $closed = self::CLOSED_REQUEST_STATUSES;
        $today  = today()->toDateString();

        $row = Client::query()
            ->companies()
            ->visibleToAdvisory($user)
            ->selectRaw(
                'count(*) as total,'
                .' count(*) filter (where not exists ('
                .'    select 1 from client_legal_team t where t.client_id = clients.id)) as no_team,'
                .' count(*) filter (where not exists ('
                .'    select 1 from client_contacts ct where ct.client_id = clients.id)) as no_contacts,'
                .' count(*) filter (where exists ('
                .'    select 1 from legal_requests r where r.client_id = clients.id'
                .'      and r.status not in (?, ?, ?)'
                .'      and r.due_date is not null and r.due_date < ?)) as overdue',
                [...$closed, $today],
            )
            ->first();

        return [
            'total'       => (int) $row->total,
            'noTeam'      => (int) $row->no_team,
            'noContacts'  => (int) $row->no_contacts,
            'overdue'     => (int) $row->overdue,
        ];
    }

    /**
     * The index screen state, normalised and clamped. Everything here round-trips
     * through the URL, so a pasted link reproduces the screen exactly.
     *
     * @return array<string, mixed>
     */
    private function readFilters(Request $request): array
    {
        $perPage = (int) $request->query('per_page', 25);

        return [
            'search'   => $this->text($request->query('search')),
            'status'   => $this->oneOf($request->query('status'), ['active', 'inactive', 'suspended']),
            'city'     => $this->oneOf($request->query('city'), array_column(SaudiCity::cases(), 'value')),
            'risk'     => $this->oneOf($request->query('risk'), self::RISKS),
            'mine'     => $request->query('mine') === '1' ? '1' : null,
            'sort'     => $this->oneOf($request->query('sort'), self::SORTS) ?? 'company_name',
            'dir'      => $request->query('dir') === 'desc' ? 'desc' : 'asc',
            'per_page' => in_array($perPage, self::PER_PAGE, true) ? $perPage : 25,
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

    /** @param array<string, mixed> $filters */
    private function scoped(User $user, array $filters): Builder
    {
        $today = today()->toDateString();

        return Client::query()
            ->companies()
            ->visibleToAdvisory($user)
            ->when($filters['search'], function (Builder $q, string $term) {
                $like = '%'.str_replace(['\\', '%', '_'], ['\\\\', '\%', '\_'], $term).'%';
                $q->where(fn (Builder $w) => $w
                    ->where('clients.name', 'ilike', $like)
                    ->orWhere('clients.company_name', 'ilike', $like)
                    ->orWhere('clients.commercial_reg', 'ilike', $like)
                    ->orWhere('clients.tax_number', 'ilike', $like));
            })
            ->when($filters['status'], fn (Builder $q, string $v) => $q->where('clients.status', $v))
            ->when($filters['city'], fn (Builder $q, string $v) => $q->where('clients.city', $v))
            // "Mine" is the same definition the 'own' scope uses, offered as a
            // filter to users whose scope is already 'all'.
            ->when($filters['mine'], fn (Builder $q) => $q->whereIn('clients.id', $user->legalTeamClientIds()))
            ->when($filters['risk'], fn (Builder $q, string $risk) => match ($risk) {
                'no_team'     => $q->doesntHave('legalTeam'),
                'no_contacts' => $q->doesntHave('contacts'),
                'overdue'     => $q->whereHas('legalRequests', fn (Builder $r) => $r
                    ->whereNotIn('status', self::CLOSED_REQUEST_STATUSES)
                    ->whereNotNull('due_date')
                    ->where('due_date', '<', $today)),
            });
    }

    /** @param array<string, mixed> $filters */
    private function ordered(Builder $query, array $filters): Builder
    {
        // The aggregate sorts reference aliases produced by withCount/withMax.
        // PostgreSQL resolves output-column names in ORDER BY, so no re-stating
        // the subquery — but the alias must exist, which is why the caller adds
        // the aggregates before paginating.
        $query->orderBy($filters['sort'], $filters['dir']);

        // Stable tiebreaker — without it, equal keys can repeat or skip rows
        // across pages.
        return $query->orderBy('clients.id');
    }
}
