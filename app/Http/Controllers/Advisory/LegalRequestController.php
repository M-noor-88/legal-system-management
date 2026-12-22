<?php

namespace App\Http\Controllers\Advisory;

use App\Domain\Advisory\Services\LegalRequestService;
use App\Domain\Advisory\Services\RequestAttachmentService;
use App\Domain\Advisory\Services\RequestCommentService;
use App\Enums\AdvisoryContractStage;
use App\Enums\LegalRequestStatus;
use App\Enums\TaskStatus;
use App\Http\Controllers\Controller;
use App\Models\AdvisoryContract;
use App\Models\Client;
use App\Models\ClientContact;
use App\Models\Court;
use App\Models\LegalRequest;
use App\Models\Lookup;
use App\Models\User;
use App\Rules\BelongsToClient;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Spatie\Activitylog\Models\Activity;

class LegalRequestController extends Controller
{
    /** Sort keys the index toolbar may ask for. Anything else falls back to created_at. */
    private const SORTS = ['created_at', 'due_date', 'priority', 'status', 'request_number', 'subject'];

    /** Page sizes offered by the pager. */
    private const PER_PAGE = [15, 25, 50];

    /**
     * Targets the office UI may ask `transition()` for.
     *
     * `pending_client` joined the list in S5, now that the company portal exists
     * to answer it. `converted` is deliberately still absent and always will be:
     * it is not a status somebody picks, it is the by-product of opening a case,
     * so it travels through convert() with the case's own form. Listing the
     * exclusion keeps it visible instead of implied.
     */
    private const OFFICE_TRANSITIONS = ['in_progress', 'under_review', 'pending_client', 'completed', 'cancelled'];

    /** Statuses that count as "open work" for the overdue figure. */
    private const CLOSED_STATUSES = ['completed', 'converted', 'cancelled'];

    public function __construct(private LegalRequestService $requests) {}

    public function index(Request $request): Response
    {
        $this->authorize('viewAny', LegalRequest::class);

        $user    = $request->user();
        $filters = $this->readFilters($request);

        $rows = $this->ordered($this->scoped($user, $filters), $filters)
            ->with([
                // `portal_active` is not display data — abilities() reads it per
                // row to decide whether «إرسال لاعتماد الشركة» can exist. Adding
                // it to an already-selected relation costs nothing; leaving it
                // out would cost one lazy load per row.
                'client:id,name,company_name,type,portal_active',
                'contact:id,name,position',
                'assignee:id,name',
            ])
            ->paginate($filters['per_page'])
            ->withQueryString()
            ->through(fn (LegalRequest $row) => $row->setAttribute('can', $this->abilities($user, $row)));

        // The assignee filter is meaningless for a user whose scope is 'own' —
        // every row they can see is already theirs.
        $seesOthers = $user->permissionScope('advisory.requests.view') !== 'own';

        return Inertia::render('Advisory/Requests/Index', [
            'requests'          => $rows,
            'filters'           => $filters,
            // Only when the filter is on — one query, and it lets the chip say
            // "العميل: شركة الفهد" instead of echoing a uuid at the operator.
            'clientFilter'      => $this->clientFilterLabel($filters['client_id']),
            'users'             => $seesOthers ? $this->advisers() : [],
            'statuses'          => LegalRequestStatus::options(),
            'statusCounts'      => $this->statusCounts($user, $filters),
            'stats'             => $this->stats($user),
            'perPageOptions'    => self::PER_PAGE,
            'canCreate'         => $user->can('create', LegalRequest::class),
            // The unassigned inbox is only honest for someone who can both act
            // on it and see it. scopeVisibleTo filters on `assigned_to = me`,
            // and an equality predicate never matches NULL — so for a scope-'own'
            // user this box would forever read zero. Withhold it rather than lie.
            //
            // `hasPermission`, not `can('assign', …)`: the policy method takes a
            // row, and there is no row here. `assign` is unscoped by design, so
            // the permission alone IS the answer.
            'canSeeUnassigned'  => $user->hasPermission('advisory.requests.assign') && $seesOthers,
        ]);
    }

    public function create(Request $request): Response
    {
        $this->authorize('create', LegalRequest::class);

        $user      = $request->user();
        $canAssign = $user->hasPermission('advisory.requests.assign');

        // `?client_id=` serves two callers: a deep link from a client file, and
        // the form's own partial reload when the operator picks a company.
        $clientId = $this->queryClientId($request) ?? '';

        return Inertia::render('Advisory/Requests/Create', [
            'clients'   => $this->selectableClients($user),
            // Representatives are fetched per company, never all at once — see
            // contactsFor() below.
            'contacts'  => $this->contactsFor($clientId),
            // Same per-company contract as `contacts`: the archive of one
            // company, never every contract in the firm (D-08).
            'contracts' => $this->contractsFor($clientId, $user),
            'users'     => $canAssign ? $this->advisers() : [],
            'canAssign' => $canAssign,
            // A contract's page links here with «طلب مراجعة», carrying the
            // company, the type and the document the review is about, so the
            // operator lands on a form that already knows what they clicked.
            // Every value is re-derived here rather than trusted: a query string
            // is user input wherever it came from.
            'prefill'   => [
                'client_id'            => $clientId,
                'type'                 => $this->queryRequestType($request) ?? '',
                'advisory_contract_id' => $this->queryContractId($request, $clientId) ?? '',
            ],
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $this->authorize('create', LegalRequest::class);

        // The id is only handed to the ownership rules once it is a UUID: a
        // malformed one compared against a uuid column is a PostgreSQL error,
        // not an empty result. `client_id`'s own rules report it either way.
        $clientId = $request->input('client_id');
        $clientId = is_string($clientId) && Str::isUuid($clientId) ? $clientId : null;

        $data = $request->validate($this->rules($request->user(), $clientId));

        // Registering a request and handing it to somebody are two different
        // powers. The form only shows the field to holders of `assign`, but the
        // form is not the security boundary. Checked as a permission rather than
        // through the policy because the row does not exist yet — and `assign`
        // is unscoped anyway.
        abort_if(
            ! empty($data['assigned_to']) && ! $request->user()->hasPermission('advisory.requests.assign'),
            403,
            'لا تملك صلاحية إسناد الطلبات',
        );

        $data['requested_by'] = $request->user()->id;

        // request_number, status and source belong to the service (D-06).
        $legalRequest = $this->requests->create($data);

        return redirect()->route('advisory.requests.show', $legalRequest)
            ->with('success', "تم تسجيل الطلب {$legalRequest->request_number}");
    }

    public function show(Request $request, LegalRequest $legalRequest): Response
    {
        $this->authorize('view', $legalRequest);

        $user = $request->user();

        $legalRequest->load([
            'client:id,name,company_name,type,phone,email,portal_active',
            'contact:id,name,position,phone,email',
            'assignee:id,name',
            'requester:id,name',
            'approver:id,name',
            'case:id,case_number,subject',
            'tasks' => fn ($q) => $q->with('assignee:id,name')->orderBy('due_date'),
        ]);

        // One query, two correlated sub-selects. The tab badges must come from
        // here and not from the deferred arrays: a badge reading 0 while its
        // data is still in flight is worse than no badge at all.
        $legalRequest->loadCount(['comments', 'attachments']);

        // Derived from the collection already loaded for the tasks tab rather
        // than a second withCount pass: no extra query, and the percentage can
        // never disagree with the list rendered beside it (D-14).
        $tasks = $legalRequest->tasks;

        return Inertia::render('Advisory/Requests/Show', [
            'request'    => $legalRequest,
            'progress'   => [
                'total'     => $tasks->count(),
                'completed' => $tasks->where('status', TaskStatus::Completed)->count(),
            ],
            'counts'     => [
                'comments'    => (int) $legalRequest->comments_count,
                'attachments' => (int) $legalRequest->attachments_count,
            ],
            'activities' => $this->activities($legalRequest),
            'can'        => [
                ...$this->abilities($user, $legalRequest),
                // A company has two files; offer the legal one only when there
                // is one and this viewer may open it. Costs no query: the client
                // is already loaded and legalTeamClientIds() is memoised.
                'viewCompany' => $legalRequest->client?->type === 'company'
                    && $user->can('viewAdvisory', $legalRequest->client),
            ],
            'users'      => $user->can('assign', $legalRequest) ? $this->advisers() : [],

            // Deferred (§2.2). The page already sits at the top of its query
            // budget with seven relations and the activity feed; two more tabs
            // loaded eagerly would break it for readers who never open them.
            // One group, so both land in a single follow-up request.
            'comments'    => Inertia::defer(fn () => $this->commentFeed($legalRequest)),
            'attachments' => Inertia::defer(fn () => $this->attachmentFeed($legalRequest)),
        ]);
    }

    public function edit(Request $request, LegalRequest $legalRequest): Response
    {
        $this->authorize('update', $legalRequest);
        $this->assertEditable($legalRequest);

        $user      = $request->user();
        $canAssign = $user->can('assign', $legalRequest);

        return Inertia::render('Advisory/Requests/Edit', [
            'request'   => $legalRequest->load(['client:id,name,company_name,type', 'contact:id,name,position']),
            // The company is fixed once the request exists, so the form is
            // offered that one client only (shown locked) — and every per-company
            // list is the stored client's, whatever the query string says.
            'clients'   => Client::query()->whereKey($legalRequest->client_id)
                ->get(['id', 'name', 'company_name', 'type']),
            'contacts'  => $this->contactsFor($legalRequest->client_id),
            'contracts' => $this->contractsFor($legalRequest->client_id, $user),
            'users'     => $canAssign ? $this->advisers() : [],
            'canAssign' => $canAssign,
        ]);
    }

    public function update(Request $request, LegalRequest $legalRequest): RedirectResponse
    {
        $this->authorize('update', $legalRequest);
        $this->assertEditable($legalRequest);

        // The company is fixed at registration (the service refuses too). The
        // edit form posts the stored id back, which is fine; another one is not.
        if ($request->filled('client_id') && (string) $request->input('client_id') !== (string) $legalRequest->client_id) {
            throw ValidationException::withMessages([
                'client_id' => 'لا يمكن نقل الطلب إلى عميل آخر بعد تسجيله',
            ]);
        }

        $data = $request->validate($this->rules($request->user(), $legalRequest->client_id, $legalRequest));

        // `status` and `assigned_to` are absent from rules() on purpose: they
        // move only through transition()/assign(), so the state machine has one
        // enforcement point (rule 7). A mass-assigned status would bypass it.
        // The service owns the contract link on this path too, so an operator
        // who corrects the type to «مراجعة عقد» here gets the same record the
        // registration form would have created (D-08).
        $this->requests->update($legalRequest, $data);

        return redirect()->route('advisory.requests.show', $legalRequest)
            ->with('success', "تم تحديث الطلب {$legalRequest->request_number}");
    }

    public function assign(Request $request, LegalRequest $legalRequest): RedirectResponse
    {
        $this->authorize('assign', $legalRequest);

        $data = $request->validate([
            'assigned_to' => [
                'required', 'uuid',
                Rule::exists('users', 'id')->where('is_active', true),
                $this->assignableRule(),
            ],
        ]);

        $assignee = User::findOrFail($data['assigned_to']);

        $this->requests->assign($legalRequest, $assignee);

        return back()->with('success', "أُسند الطلب {$legalRequest->request_number} إلى {$assignee->name}");
    }

    public function transition(Request $request, LegalRequest $legalRequest): RedirectResponse
    {
        $data = $request->validate([
            'status' => ['required', Rule::in(self::OFFICE_TRANSITIONS)],
            'reason' => ['nullable', 'string', 'max:2000'],
        ]);

        $to   = LegalRequestStatus::from($data['status']);
        $from = $legalRequest->status;

        // Separation of duties (D-04): approving work and doing work are
        // different permissions. Gating on "can update" alone would let an
        // adviser sign off their own request, which is the whole point of the
        // approval step.
        if ($this->needsApprovalPermission($from, $to)) {
            $this->authorize('approve', $legalRequest);
        } else {
            $this->authorize('update', $legalRequest);
        }

        $this->requests->transition($legalRequest, $to, [
            'actor'  => $request->user(),
            'reason' => $data['reason'] ?? null,
        ]);

        return back()->with('success', $this->transitionMessage($legalRequest, $to));
    }

    /**
     * The conversion form (requirement 11).
     *
     * A page rather than a dialog, and not for want of trying: `legal_cases`
     * requires a lawyer, a court, a case type and the client's standing in it,
     * and a request holds none of those. Four mandatory selects do not belong in
     * a confirmation box, and Inertia validation errors have nowhere to render
     * inside one.
     */
    public function convertForm(LegalRequest $legalRequest): Response
    {
        $this->authorize('convert', $legalRequest);
        $this->assertConvertible($legalRequest);

        $legalRequest->load([
            'client:id,name,company_name,type',
            'assignee:id,name',
        ]);

        // One aggregate rather than a collection the page would count in JS: the
        // panel needs the numbers, not the rows.
        //
        // reorder() is mandatory, not tidiness: the attachments() relation carries
        // ->latest(), and PostgreSQL rejects `ORDER BY created_at` on a query whose
        // select list is aggregates — the column is neither grouped nor aggregated.
        // (loadCount() gets away with it only because withCount() nulls the orders
        // itself.)
        $attachments = $legalRequest->attachments()
            ->reorder()
            ->selectRaw('count(*) AS total, count(*) filter (where is_internal = false) AS shared')
            ->first();

        return Inertia::render('Advisory/Requests/Convert', [
            'request'  => $legalRequest,
            'moving'   => [
                'attachments' => (int) ($attachments->total ?? 0),
                'shared'      => (int) ($attachments->shared ?? 0),
                'tasks'       => $legalRequest->tasks()->whereNull('case_id')->count(),
            ],
            'lawyers'  => $this->activeStaff(),
            'courts'   => Court::orderBy('name')->get(['id', 'name' , 'city']),
        ]);
    }

    public function convert(Request $request, LegalRequest $legalRequest): RedirectResponse
    {
        $this->authorize('convert', $legalRequest);
        $this->assertConvertible($legalRequest);

        // The same contract as CaseController::store, minus `client_id`: the
        // client comes from the request and is not the operator's to choose —
        // converting must not become a side door for opening a case on somebody
        // else's file.
        $data = $request->validate([
            'lawyer_id'         => ['required', 'uuid', Rule::exists('users', 'id')->where('is_active', true)],
            'court_id'          => ['required', 'integer', 'exists:courts,id'],
            'court_division'    => ['nullable', 'string', 'max:100'],
            'subject'           => ['required', 'string', 'max:300'],
            'type'              => ['required', Rule::exists('lookups', 'key')->where('group', 'case_type')],
            'client_role'       => ['required', Rule::exists('lookups', 'key')->where('group', 'client_role')],
            'najiz_case_number' => ['nullable', 'string', 'max:50'],
            'najiz_url'         => ['nullable', 'url', 'max:500'],
            'description'       => ['nullable', 'string'],
            'filed_at'          => ['nullable', 'date'],
        ]);

        $case = $this->requests->convertToCase($legalRequest, $data, $request->user());

        return redirect()->route('cases.show', $case)->with(
            'success',
            "حُوّل الطلب {$legalRequest->request_number} إلى القضية {$case->case_number}",
        );
    }

    /* ── Internals ─────────────────────────────────────────────────────────── */

    /**
     * The two state guards, ahead of the form as well as the write.
     *
     * The service re-checks both — it is the domain boundary and the portal is
     * not the only possible caller — but repeating them here means an operator
     * who follows a stale link reads why, instead of filling in a whole case
     * form and being refused on submit.
     */
    private function assertConvertible(LegalRequest $legalRequest): void
    {
        abort_if(
            $legalRequest->case_id !== null,
            422,
            'هذا الطلب مرتبط بقضية قائمة — العمل يتم داخلها',
        );

        abort_unless(
            $legalRequest->status->canTransitionTo(LegalRequestStatus::Converted),
            422,
            'لا يمكن تحويل طلب في حالة ('.$legalRequest->status->label().') إلى قضية',
        );
    }

    /**
     * Approval-side transitions: signing work off, sending it out to the client,
     * and sending it back. All three are the reviewer's act, never the executor's.
     */
    private function needsApprovalPermission(LegalRequestStatus $from, LegalRequestStatus $to): bool
    {
        // Handing the firm's work product to the client is an external
        // publication, and the state machine only reaches it from `under_review`
        // — i.e. it is structurally a post-review act. Gating it on `update`
        // would let an adviser route their own draft past their reviewer
        // straight to the company, which is the exact thing D-04 separates.
        if ($to === LegalRequestStatus::PendingClient) {
            return true;
        }

        if ($to === LegalRequestStatus::Completed) {
            return true;
        }

        // Returning to work FROM a review stage is the rejection path; returning
        // to work from `new` is simply starting, and belongs to `update`.
        return $to === LegalRequestStatus::InProgress
            && in_array($from, [LegalRequestStatus::UnderReview, LegalRequestStatus::PendingClient], true);
    }

    private function transitionMessage(LegalRequest $legalRequest, LegalRequestStatus $to): string
    {
        return match ($to) {
            LegalRequestStatus::UnderReview   => "أُرسل الطلب {$legalRequest->request_number} للمراجعة الداخلية",
            LegalRequestStatus::PendingClient => "أُرسل الطلب {$legalRequest->request_number} لاعتماد الشركة — سيصلك إشعار فور ردّها",
            LegalRequestStatus::Completed     => "اعتُمد الطلب {$legalRequest->request_number} وأُغلق",
            LegalRequestStatus::InProgress    => "أُعيد الطلب {$legalRequest->request_number} إلى التنفيذ",
            LegalRequestStatus::Cancelled     => "أُلغي الطلب {$legalRequest->request_number}",
            default                           => "تم تحديث حالة الطلب {$legalRequest->request_number}",
        };
    }

    /**
     * A record in a terminal state is history, not a working document. The
     * policy is permission-shaped and state-blind, so the state guard lives here.
     */
    private function assertEditable(LegalRequest $legalRequest): void
    {
        abort_if(
            $legalRequest->status->isFinal(),
            422,
            'لا يمكن تعديل طلب في حالة نهائية ('.$legalRequest->status->label().')',
        );
    }

    /**
     * What this user may do to this row, resolved once on the server so the UI
     * never has to re-derive permission × data scope × state machine.
     *
     * @return array<string, bool>
     */
    private function abilities(User $user, LegalRequest $row): array
    {
        $status    = $row->status;
        $canUpdate = $user->can('update', $row);
        $canReview = $user->can('approve', $row);

        return [
            'update'  => $canUpdate && ! $status->isFinal(),
            'assign'  => $user->can('assign', $row) && ! $status->isFinal(),
            'submit'  => $canUpdate && $status->canTransitionTo(LegalRequestStatus::UnderReview),
            // Not from `under_review` when the company must approve and can:
            // that review continues to the company (sendToClient), and the
            // service refuses the shortcut — see assertTargetInvariants().
            'approve' => $canReview && $status->canTransitionTo(LegalRequestStatus::Completed)
                && ! ($status === LegalRequestStatus::UnderReview
                    && $row->requires_client_approval
                    && (bool) $row->client?->portal_active),
            'reject'  => $canReview
                && $this->needsApprovalPermission($status, LegalRequestStatus::InProgress)
                && $status->canTransitionTo(LegalRequestStatus::InProgress),
            // Three conditions, all of which the server would enforce anyway.
            // The portal_active one is here so the button is absent rather than
            // present-and-refused: an operator who clicks it and reads a 422 has
            // been told the same thing one step too late. `portal_active` is in
            // the client's select list for exactly this reason — reading it must
            // not cost a lazy load per row.
            'sendToClient' => $canReview
                && $status->canTransitionTo(LegalRequestStatus::PendingClient)
                && $row->requires_client_approval
                && (bool) $row->client?->portal_active,
            'cancel'  => $canUpdate && $status->canTransitionTo(LegalRequestStatus::Cancelled),
            // Derived from the enum, never from a hand-written status list: two
            // hand-maintained copies of the same fact drift apart. `case_id`
            // must be null — a request already filed under a case is worked on
            // inside it (D-07).
            'convert' => $user->can('convert', $row)
                && $row->case_id === null
                && $status->canTransitionTo(LegalRequestStatus::Converted),
            'comment' => $user->can('comment', $row),
            // Whether the internal/external switch appears at all. Staff always
            // have the choice; it exists as an ability so the shared timeline
            // component can be driven identically from the portal, where it is
            // always false.
            'commentInternal'   => $user->can('comment', $row),
            // Converted/cancelled: internal notes only — nothing new is
            // published to a closed company thread (the service refuses too).
            'commentPublic'     => $user->can('comment', $row) && ! $row->isClosedToCompany(),
            'attach'            => $user->can('attach', $row),
            'manageAttachments' => $user->can('shareAttachment', $row),
            'shareAttachments'  => $user->can('shareAttachment', $row) && ! $row->isClosedToCompany(),
        ];
    }

    /**
     * The form contract for both registration and edit.
     *
     * `$clientId` is the company the links must belong to: the posted one on
     * registration (already UUID-checked), the STORED one on edit — where
     * `client_id` is not a field at all, because a request never changes company.
     *
     * @return array<string, mixed>
     */
    private function rules(User $user, ?string $clientId, ?LegalRequest $existing = null): array
    {
        $clientRules = $existing === null
            ? [
                'client_id' => [
                    'required', 'uuid', 'exists:clients,id',
                    // Same reach as the picker: an adviser whose company scope is
                    // 'own' registers requests only for companies on their team.
                    function (string $attribute, mixed $value, \Closure $fail) use ($user) {
                        if ($this->restrictsClients($user) && ! \in_array((string) $value, $user->legalTeamClientIds(), true)) {
                            $fail('حقل العميل خارج نطاق الشركات المتاحة لك.');
                        }
                    },
                ],
            ]
            : [];

        return [
            ...$clientRules,
            // Two guards (principle 7): this rule for the form, and the service's
            // own check for every other caller (the portal form posts it too).
            'contact_id'            => ['nullable', 'uuid', new BelongsToClient('client_contacts', $clientId)],
            'type'                  => ['required', Rule::exists('lookups', 'key')->where('group', 'legal_request_type')],
            'priority'              => ['required', Rule::exists('lookups', 'key')->where('group', 'task_priority')],
            'subject'               => ['required', 'string', 'max:300'],
            'description'           => ['nullable', 'string'],
            // Free text by design — departments differ from one client company
            // to the next, so an office-wide lookup would be the wrong shape.
            'requesting_department' => ['nullable', 'string', 'max:150'],
            'due_date'              => ['nullable', 'date'],
            'expected_days'         => ['nullable', 'integer', 'min:1', 'max:365'],
            'requires_client_approval' => ['boolean'],
            'assigned_to'           => ['nullable', 'uuid', Rule::exists('users', 'id')->where('is_active', true), $this->assignableRule()],

            // ── The contract a review is about (D-08) ────────────────────
            // Three fields, one outcome. Pick an existing contract to add this
            // review to its history, or leave it blank and describe the document
            // — the service creates the record either way, so the mandatory link
            // is never enforced by refusing the form (ق-5). All three are
            // ignored outright unless `type = contract_review`.
            'advisory_contract_id'   => ['nullable', 'uuid', new BelongsToClient('advisory_contracts', $clientId)],
            'contract_title'         => ['nullable', 'string', 'max:300'],
            'contract_counterparty'  => ['nullable', 'string', 'max:200'],
        ];
    }

    /** The display name behind an active `client_id` filter, or null. */
    private function clientFilterLabel(?string $clientId): ?string
    {
        if (! $clientId) {
            return null;
        }

        $client = Client::whereKey($clientId)->first(['company_name', 'name']);

        return $client ? ($client->company_name ?: $client->name) : null;
    }

    /**
     * Active staff who can be handed a request — exactly the set assign() and
     * the create form accept (LegalRequestService::assignableUsers), so the
     * picker never offers a name the server would refuse.
     */
    private function advisers(): Collection
    {
        return LegalRequestService::assignableUsers()
            ->select('id', 'name')
            ->orderBy('name')
            ->get();
    }

    /**
     * Lawyers offered by the conversion form. A case lawyer is not a request
     * assignee, so this list keeps its own (pre-existing) definition.
     */
    private function activeStaff(): Collection
    {
        return User::query()
            ->where('is_active', true)
            ->select('id', 'name')
            ->orderBy('name')
            ->get();
    }

    /** The validation half of advisers(): same query, one row. */
    private function assignableRule(): \Closure
    {
        return function (string $attribute, mixed $value, \Closure $fail) {
            if (is_string($value) && Str::isUuid($value)
                && ! LegalRequestService::assignableUsers()->whereKey($value)->exists()) {
                $fail('المستخدم المختار لا يملك صلاحية فتح الطلبات القانونية وتنفيذها.');
            }
        };
    }

    /**
     * Whether this user's client picker is narrowed to their legal teams: only
     * when their company scope is 'own'. A user without the companies permission
     * at all (the intake desk) still registers for any client, as before.
     */
    private function restrictsClients(User $user): bool
    {
        return $user->permissionScope('advisory.companies.view') === 'own';
    }

    /**
     * Clients selectable on the form — all of them, not companies only. The
     * advisory unit is aimed at corporate clients, but an individual client can
     * legitimately ask for an opinion, and refusing that at the form would push
     * staff to register it as something it is not.
     *
     * Row-scoped like the company file: an adviser whose `advisory.companies.view`
     * is 'own' is offered the companies on their legal team, not the firm's
     * whole client list.
     */
    private function selectableClients(User $user): Collection
    {
        return Client::query()
            ->when($this->restrictsClients($user), fn (Builder $q) => $q->visibleToAdvisory($user))
            ->select('id', 'name', 'company_name', 'type')
            ->orderBy('name')
            ->get();
    }

    /**
     * A `?client_id=` that names a real client, or null. Validated before it
     * reaches a query: PostgreSQL raises a syntax error, not an empty result,
     * when a non-UUID is compared against a uuid column.
     */
    private function queryClientId(Request $request): ?string
    {
        $id = $this->text($request->query('client_id'));

        if (! $id || ! preg_match('/^[0-9a-f-]{36}$/i', $id)) {
            return null;
        }

        return Client::whereKey($id)->exists() ? $id : null;
    }

    /**
     * A `?advisory_contract_id=` from a contract's own page, kept only when the
     * contract really belongs to the company the form was opened for.
     *
     * ⭐ The ownership check is the whole point, not defensive padding: a
     * mismatched pair would seed the form with a review filed against another
     * company's document — the same accident `pickClient()` guards against on
     * the client side by clearing the selection whenever the company changes.
     */
    private function queryContractId(Request $request, string $clientId): ?string
    {
        $id = $this->text($request->query('advisory_contract_id'));

        if ($clientId === '' || ! $id || ! preg_match('/^[0-9a-f-]{36}$/i', $id)) {
            return null;
        }

        return AdvisoryContract::whereKey($id)->where('client_id', $clientId)->exists() ? $id : null;
    }

    /**
     * A `?type=` naming a live request type. Checked against the `lookups` table
     * and not against LegalRequestType, for the same reason rules() does: the
     * enum is only the seed source, and the admin may have added types since.
     */
    private function queryRequestType(Request $request): ?string
    {
        $type = $this->text($request->query('type'));

        if (! $type) {
            return null;
        }

        return Lookup::query()
            ->where('group', 'legal_request_type')
            ->where('key', $type)
            ->exists() ? $type : null;
    }

    /**
     * The representatives of one company. Fetched per company (one indexed
     * lookup on client_contacts.client_id) rather than shipping every contact of
     * every client with the form, which grows as clients × contacts.
     */
    private function contactsFor(?string $clientId): Collection
    {
        if (! $clientId) {
            return new Collection();   // no query — there is nothing to ask for
        }

        return ClientContact::query()
            ->where('client_id', $clientId)
            ->select('id', 'client_id', 'name', 'position', 'is_primary')
            ->orderByDesc('is_primary')
            ->orderBy('name')
            ->get();
    }

    /**
     * The contracts of ONE company, offered when the request is a review (D-08)
     * so a second look at the same document joins its history rather than
     * forking a duplicate archive entry.
     *
     * Archived contracts are excluded: nobody opens a review against a document
     * the office has taken out of service.
     *
     * Row-scoped for a user whose `advisory.contracts.view` is 'own' (the legal
     * team), so the picker lists only contracts that user could open.
     */
    private function contractsFor(?string $clientId, User $user): Collection
    {
        if (! $clientId) {
            return new Collection();
        }

        return AdvisoryContract::query()
            ->when(
                $user->permissionScope('advisory.contracts.view') === 'own',
                fn (Builder $q) => $q->visibleTo($user),
            )
            ->where('client_id', $clientId)
            ->where('stage', '!=', AdvisoryContractStage::Archived->value)
            ->select('id', 'contract_number', 'title')
            ->orderBy('contract_number')
            ->get();
    }

    /**
     * The full timeline — the office sees internal entries too, which is the
     * whole reason `is_internal` exists.
     *
     * @return \Illuminate\Support\Collection<int, array<string, mixed>>
     */
    private function commentFeed(LegalRequest $legalRequest)
    {
        return $legalRequest->comments()
            ->with(['author', 'contact:id,name,position'])
            ->get()
            ->map(RequestCommentService::payload(...));
    }

    /** @return \Illuminate\Support\Collection<int, array<string, mixed>> */
    private function attachmentFeed(LegalRequest $legalRequest)
    {
        $base = "/advisory/requests/{$legalRequest->id}/attachments";

        return $legalRequest->attachments()
            ->with(['uploader:id,name', 'uploaderClient:id,name,company_name'])
            ->get()
            ->map(fn ($a) => RequestAttachmentService::payload($a, $base));
    }

    /** @return \Illuminate\Support\Collection<int, array<string, mixed>> */
    private function activities(LegalRequest $legalRequest)
    {
        return Activity::query()
            ->where('subject_type', LegalRequest::class)
            ->where('subject_id', $legalRequest->id)
            ->with('causer:id,name')
            ->latest()
            ->limit(20)
            ->get()
            ->map(fn (Activity $a) => [
                'id'          => (string) $a->id,
                'description' => $a->description,
                'causer_name' => $a->causer?->name ?? 'النظام',
                'properties'  => $a->properties ? $a->properties->toArray() : [],
                'created_at'  => $a->created_at?->toISOString(),
            ]);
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
            'search'      => $this->text($request->query('search')),
            'status'      => $this->oneOf($request->query('status'), array_column(LegalRequestStatus::cases(), 'value')),
            // Set by the company file and by the individual client's page, so
            // both have a way into this list narrowed to one client.
            'client_id'   => $this->uuid($request->query('client_id')),
            'type'        => $this->text($request->query('type')),
            'priority'    => $this->text($request->query('priority')),
            'assigned_to' => $this->text($request->query('assigned_to')),
            'unassigned'  => $request->query('unassigned') === '1' ? '1' : null,
            'due'         => $this->oneOf($request->query('due'), ['overdue', 'today', 'week']),
            'sort'        => $this->oneOf($request->query('sort'), self::SORTS) ?? 'created_at',
            'dir'         => $request->query('dir') === 'asc' ? 'asc' : 'desc',
            'per_page'    => in_array($perPage, self::PER_PAGE, true) ? $perPage : 25,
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
     * A query value only if it looks like a UUID. PostgreSQL raises a syntax
     * error — not an empty result — when a malformed string is compared against
     * a uuid column, so this must be checked before it reaches the query.
     */
    private function uuid(mixed $value): ?string
    {
        $text = $this->text($value);

        return $text && preg_match('/^[0-9a-f-]{36}$/i', $text) ? $text : null;
    }

    /**
     * The filtered request query, row-scoped to the user.
     *
     * `$except` drops one filter so a facet can count itself honestly — the
     * status tabs must show what each tab *would* contain under the other
     * active filters, not what the current tab already selected.
     *
     * @param array<string, mixed> $filters
     */
    private function scoped(User $user, array $filters, ?string $except = null): Builder
    {
        $today = today()->toDateString();
        $use   = fn (string $key) => $except !== $key ? $filters[$key] : null;

        return LegalRequest::query()
            ->visibleTo($user)
            ->when($use('search'), function (Builder $q, string $term) {
                $like = '%'.str_replace(['\\', '%', '_'], ['\\\\', '\%', '\_'], $term).'%';
                $q->where(fn (Builder $w) => $w
                    ->where('legal_requests.request_number', 'ilike', $like)
                    ->orWhere('legal_requests.subject', 'ilike', $like)
                    ->orWhere('legal_requests.description', 'ilike', $like)
                    ->orWhereHas('client', fn (Builder $c) => $c
                        ->where('name', 'ilike', $like)
                        ->orWhere('company_name', 'ilike', $like)));
            })
            ->when($use('status'), fn (Builder $q, string $v) => $q->where('legal_requests.status', $v))
            ->when($use('client_id'), fn (Builder $q, string $v) => $q->where('legal_requests.client_id', $v))
            ->when($use('type'), fn (Builder $q, string $v) => $q->where('legal_requests.type', $v))
            ->when($use('priority'), fn (Builder $q, string $v) => $q->where('legal_requests.priority', $v))
            ->when($use('assigned_to'), fn (Builder $q, string $v) => $q->where('legal_requests.assigned_to', $v))
            // Hits the partial index legal_requests_unassigned_idx (D-04).
            ->when($use('unassigned'), fn (Builder $q) => $q->unassigned())
            // A due window is a question about outstanding work, so a closed
            // request is never in one. Plain comparisons, not whereDate(): the
            // column is already a DATE, and a ::date cast stops PostgreSQL using
            // the (status, due_date) index.
            ->when($use('due'), fn (Builder $q, string $v) => match ($v) {
                'overdue' => $q->where('legal_requests.due_date', '<', $today)
                    ->whereNotIn('legal_requests.status', self::CLOSED_STATUSES),
                'today'   => $q->where('legal_requests.due_date', '=', $today)
                    ->whereNotIn('legal_requests.status', self::CLOSED_STATUSES),
                'week'    => $q->whereBetween('legal_requests.due_date', [$today, today()->addDays(7)->toDateString()])
                    ->whereNotIn('legal_requests.status', self::CLOSED_STATUSES),
            });
    }

    /** @param array<string, mixed> $filters */
    private function ordered(Builder $query, array $filters): Builder
    {
        $sort = $filters['sort'];
        $dir  = $filters['dir'];

        if ($sort === 'priority') {
            // Priority is admin-managed master data (lookups.task_priority), so
            // "high before low" is the admin's own ordering, not alphabetical.
            $query->select('legal_requests.*')
                ->leftJoin('lookups', fn ($join) => $join
                    ->on('lookups.key', '=', 'legal_requests.priority')
                    ->where('lookups.group', '=', 'task_priority'))
                ->orderBy('lookups.sort_order', $dir);
        } else {
            $query->orderBy('legal_requests.'.$sort, $dir);
        }

        // Stable tiebreaker — without it, equal keys can repeat or skip rows
        // across pages.
        return $query->orderBy('legal_requests.id');
    }

    /**
     * Tab counts, honest under the other active filters.
     *
     * @param array<string, mixed> $filters
     * @return array<string, int>
     */
    private function statusCounts(User $user, array $filters): array
    {
        $rows = $this->scoped($user, $filters, 'status')
            ->selectRaw('legal_requests.status as status, count(*) as aggregate')
            ->groupBy('legal_requests.status')
            ->pluck('aggregate', 'status');

        $counts = ['all' => (int) $rows->sum()];

        foreach (LegalRequestStatus::cases() as $case) {
            $counts[$case->value] = (int) ($rows[$case->value] ?? 0);
        }

        return $counts;
    }

    /**
     * Page-level totals — deliberately *not* filter-scoped. They answer "what is
     * the state of the pipeline", which is a different question from "what did I
     * just filter to". Each one is clickable in the UI and applies its filter.
     *
     * One pass with conditional aggregates rather than four COUNT queries — each
     * of those was a separate scan of the same rows (rule 2.3).
     *
     * @return array<string, int>
     */
    private function stats(User $user): array
    {
        $today = today()->toDateString();

        $row = LegalRequest::query()
            ->visibleTo($user)
            ->selectRaw(
                'count(*) as total,'
                .' count(*) filter (where legal_requests.assigned_to is null) as unassigned,'
                .' count(*) filter (where legal_requests.status not in (?, ?, ?)'
                .'                   and legal_requests.due_date < ?) as overdue,'
                .' count(*) filter (where legal_requests.status = ?) as pending_review',
                [...self::CLOSED_STATUSES, $today, LegalRequestStatus::UnderReview->value],
            )
            ->first();

        return [
            'total'         => (int) $row->total,
            'unassigned'    => (int) $row->unassigned,
            'overdue'       => (int) $row->overdue,
            'pendingReview' => (int) $row->pending_review,
        ];
    }
}
