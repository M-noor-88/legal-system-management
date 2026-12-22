<?php

namespace App\Http\Controllers\Portal;

use App\Domain\Advisory\Services\LegalRequestService;
use App\Domain\Advisory\Services\RequestAttachmentService;
use App\Domain\Advisory\Services\RequestCommentService;
use App\Enums\LegalRequestSource;
use App\Enums\LegalRequestStatus;
use App\Http\Controllers\Controller;
use App\Models\ClientContact;
use App\Models\LegalRequest;
use App\Rules\BelongsToClient;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * The company's own view of its legal requests (D-11, requirement 9).
 *
 * Two things separate this from the office controller and neither is cosmetic:
 *
 *  1. There is no RBAC here. The portal has one identity — the `clients` row —
 *     so authorisation is ownership plus state, checked by hand in every action.
 *  2. Every read is filtered to what the company may see IN SQL. `is_internal`
 *     rows are excluded by the query, never by a collection filter after the
 *     fact, because a filter that runs after the load is one refactor away from
 *     not running at all.
 */
class PortalLegalRequestController extends Controller
{
    /** Page size. The portal's first paginated list — every other one uses ->get(). */
    private const PER_PAGE = 15;

    /** The seven internal statuses folded into the three the company acts on. */
    private const TABS = [
        'awaiting' => [LegalRequestStatus::PendingClient],
        'active'   => [LegalRequestStatus::New, LegalRequestStatus::InProgress, LegalRequestStatus::UnderReview],
        'closed'   => [LegalRequestStatus::Completed, LegalRequestStatus::Converted, LegalRequestStatus::Cancelled],
    ];

    public function __construct(
        private LegalRequestService $requests,
        private RequestCommentService $comments,
        private RequestAttachmentService $attachments,
    ) {}

    public function index(Request $request): Response
    {
        $client = Auth::guard('client')->user();
        $tab    = $this->tab($request->query('tab'));

        $rows = $client->legalRequests()
            ->when($tab, fn (Builder $q, string $key) => $q->whereIn('status', $this->statusValues($key)))
            ->withCount(['comments as comments_count' => fn (Builder $q) => $q->where('is_internal', false)])
            ->orderByDesc('created_at')
            ->paginate(self::PER_PAGE)
            ->withQueryString()
            ->through(fn (LegalRequest $row) => [
                'id'             => $row->id,
                'request_number' => $row->request_number,
                'subject'        => $row->subject,
                'type'           => $row->type,
                'status'         => $row->status->value,
                'created_at'     => $row->created_at?->toISOString(),
                'comments_count' => (int) $row->comments_count,
            ]);

        return Inertia::render('Portal/Requests/Index', [
            'requests'   => $rows,
            'tab'        => $tab,
            'tabCounts'  => $this->tabCounts(),
            'canSubmit'  => true,
        ]);
    }

    public function create(): Response
    {
        return Inertia::render('Portal/Requests/Create', [
            'contacts' => $this->contacts(),
            // Sent explicitly rather than inferred from `contacts` being empty:
            // a company that has not registered a representative yet is still a
            // company, and would otherwise lose its company-only fields.
            'isCompany' => $this->isCompany(),
            'maxKb'     => RequestAttachmentService::MAX_KB,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $client = Auth::guard('client')->user();

        $data = $request->validate([
            'type'        => ['required', Rule::exists('lookups', 'key')->where('group', 'legal_request_type')],
            'subject'     => ['required', 'string', 'max:300'],
            'description' => ['nullable', 'string', 'max:5000'],
            // Only the signed-in company's own representatives (principle 7).
            // The service re-checks against the same client id.
            'contact_id'  => ['nullable', 'uuid', new BelongsToClient('client_contacts', $client->id)],
            // Free text, like the office form — departments differ from one
            // company to the next, so a lookup would be one office-wide list
            // applied to everybody (documented exception in CLAUDE.md).
            'requesting_department' => ['nullable', 'string', 'max:150'],
            // Shown only when the company picks «مراجعة عقد» (D-08 path أ), and
            // asked for the same reason as the department above: what the
            // contract is called and who it is with are facts only the company
            // holds. Everything else about the document — its type, its dates,
            // its renewal terms — the office establishes while reading it, so
            // none of that is asked here.
            'contract_title'        => ['nullable', 'string', 'max:300'],
            'contract_counterparty' => ['nullable', 'string', 'max:200'],
            'file'        => [
                'nullable', 'file',
                'max:'.RequestAttachmentService::MAX_KB,
                'mimes:'.RequestAttachmentService::MIMES,
            ],
        ]);

        // Everything the company is NOT asked is decided here rather than left to
        // the form. Priority especially: offered as a field, every request would
        // arrive "high", which is the same as having no priority at all. The
        // office sets it while looking at its own workload.
        //
        // The requesting department is the opposite case, and the distinction is
        // the whole point: it is a fact only the COMPANY holds. The office learns
        // it by asking them, so not asking here just moves the question to a
        // phone call. It is company-only, though — an individual has no
        // departments, so the value is dropped rather than trusted.
        $legalRequest = $this->requests->create([
            'client_id'                => $client->id,
            'contact_id'               => $data['contact_id'] ?? null,
            'type'                     => $data['type'],
            'priority'                 => 'medium',
            'subject'                  => $data['subject'],
            'description'              => $data['description'] ?? null,
            'requesting_department'    => $this->isCompany() ? ($data['requesting_department'] ?? null) : null,
            'source'                   => LegalRequestSource::Portal->value,
            'requires_client_approval' => false,
            // Consumed by AdvisoryContractService::ensureForRequest and stripped
            // before the row is written — a review always ends up with a contract
            // record, whether or not the company described the document (ق-5).
            'contract_title'           => $data['contract_title'] ?? null,
            'contract_counterparty'    => $data['contract_counterparty'] ?? null,
        ]);

        if ($request->hasFile('file')) {
            $this->attachments->store(
                $legalRequest,
                $request->file('file'),
                null,
                null,
                $client,
                // A file the company sent is a file the company can see.
                isInternal: false,
            );
        }

        return redirect()->route('portal.requests.show', $legalRequest)
            ->with('success', "تم إرسال طلبكم برقم {$legalRequest->request_number} — سيتواصل معكم المكتب قريباً");
    }

    public function show(LegalRequest $legalRequest): Response
    {
        $this->ensureOwner($legalRequest);

        $legalRequest->load([
            'contact:id,name,position',
            // 🔴 The confidentiality boundary, enforced in the query. Both of
            // these are asserted in PortalDataIsolationTest.
            'comments' => fn ($q) => $q->where('is_internal', false)
                ->with(['author', 'contact:id,name,position']),
            'attachments' => fn ($q) => $q->where('is_internal', false)
                ->with(['uploader:id,name', 'uploaderClient:id,name,company_name']),
        ]);

        $base = "/portal/requests/{$legalRequest->id}/attachments";

        return Inertia::render('Portal/Requests/Show', [
            'request' => [
                'id'             => $legalRequest->id,
                'request_number' => $legalRequest->request_number,
                'subject'        => $legalRequest->subject,
                'description'    => $legalRequest->description,
                'type'           => $legalRequest->type,
                'status'         => $legalRequest->status->value,
                'created_at'     => $legalRequest->created_at?->toISOString(),
                'due_date'       => $legalRequest->due_date?->toDateString(),
                'contact'        => $legalRequest->contact
                    ? ['name' => $legalRequest->contact->name, 'position' => $legalRequest->contact->position]
                    : null,
                // The company's own attribution, read back to them.
                'requesting_department' => $legalRequest->requesting_department,
            ],
            'comments'    => $legalRequest->comments->map(RequestCommentService::payload(...))->values(),
            'attachments' => $legalRequest->attachments
                ->map(fn ($a) => RequestAttachmentService::payload($a, $base))
                ->values(),
            'contacts' => $this->contacts(),
            'can'      => [
                // Actions appear on STATE, not only on identity: an approve
                // button on a request nobody asked them to approve is noise.
                'decide'   => $legalRequest->status === LegalRequestStatus::PendingClient,
                'withdraw' => $this->isWithdrawable($legalRequest),
                'comment'  => ! $legalRequest->status->isFinal(),
                'attach'   => ! $legalRequest->status->isFinal(),
            ],
            'maxKb' => RequestAttachmentService::MAX_KB,
        ]);
    }

    public function approve(Request $request, LegalRequest $legalRequest): RedirectResponse
    {
        $this->ensureOwner($legalRequest);
        $this->ensureAwaitingDecision($legalRequest);

        $data = $request->validate([
            'contact_id' => ['nullable', 'uuid', 'exists:client_contacts,id'],
        ]);

        $this->requests->transition($legalRequest, LegalRequestStatus::Completed, [
            'actor'   => Auth::guard('client')->user(),
            'contact' => $this->ownContact($legalRequest, $data['contact_id'] ?? null),
        ]);

        return back()->with('success', 'شكراً لكم — تم اعتماد الطلب وإبلاغ المكتب');
    }

    public function reject(Request $request, LegalRequest $legalRequest): RedirectResponse
    {
        $this->ensureOwner($legalRequest);
        $this->ensureAwaitingDecision($legalRequest);

        $data = $request->validate([
            'reason'     => ['required', 'string', 'min:3', 'max:2000'],
            'contact_id' => ['nullable', 'uuid', 'exists:client_contacts,id'],
        ]);

        $this->requests->transition($legalRequest, LegalRequestStatus::InProgress, [
            'actor'   => Auth::guard('client')->user(),
            'reason'  => $data['reason'],
            'contact' => $this->ownContact($legalRequest, $data['contact_id'] ?? null),
        ]);

        return back()->with('success', 'أُعيد الطلب إلى المكتب مع ملاحظاتكم');
    }

    /**
     * Withdraw a request the office has not started on.
     *
     * Bounded to `new` + unassigned deliberately: once an adviser is on it,
     * cancelling from one side would discard work already done. After that the
     * company asks in a comment and the office cancels.
     */
    public function withdraw(Request $request, LegalRequest $legalRequest): RedirectResponse
    {
        $this->ensureOwner($legalRequest);

        abort_unless(
            $this->isWithdrawable($legalRequest),
            422,
            'لا يمكن سحب الطلب بعد أن بدأ المكتب العمل عليه — يمكنكم طلب الإلغاء بتعليق',
        );

        $data = $request->validate([
            'contact_id' => ['nullable', 'uuid', 'exists:client_contacts,id'],
        ]);

        $this->requests->transition($legalRequest, LegalRequestStatus::Cancelled, [
            'actor'   => Auth::guard('client')->user(),
            'contact' => $this->ownContact($legalRequest, $data['contact_id'] ?? null),
        ]);

        return redirect()->route('portal.requests.index')
            ->with('success', "تم سحب الطلب {$legalRequest->request_number}");
    }

    /* ── Internals ─────────────────────────────────────────────────────────── */

    private function isWithdrawable(LegalRequest $legalRequest): bool
    {
        return $legalRequest->status === LegalRequestStatus::New
            && $legalRequest->assigned_to === null;
    }

    private function ensureAwaitingDecision(LegalRequest $legalRequest): void
    {
        abort_unless(
            $legalRequest->status === LegalRequestStatus::PendingClient,
            422,
            'هذا الطلب ليس بانتظار اعتمادكم',
        );
    }

    /** 404, not 403 — another company's request must not be confirmed to exist. */
    private function ensureOwner(LegalRequest $legalRequest): void
    {
        abort_unless($legalRequest->client_id === Auth::guard('client')->id(), 404);
    }

    /**
     * Whether the signed-in client is a corporate one.
     *
     * Gates the two company-only fields: an individual IS the requester, so they
     * have neither a representative to name nor a department to name (S4).
     */
    private function isCompany(): bool
    {
        return Auth::guard('client')->user()?->type === 'company';
    }

    /** A contact id only if it is genuinely this company's representative. */
    private function ownContact(LegalRequest $legalRequest, ?string $contactId): ?string
    {
        if ($contactId === null) {
            return null;
        }

        return ClientContact::where('id', $contactId)
            ->where('client_id', $legalRequest->client_id)
            ->exists() ? $contactId : null;
    }

    /**
     * The company's representatives, primary first. Empty for an individual
     * client, who IS the requester and has nobody to name (S4).
     *
     * @return \Illuminate\Support\Collection<int, array<string, mixed>>
     */
    private function contacts()
    {
        return ClientContact::where('client_id', Auth::guard('client')->id())
            ->orderByDesc('is_primary')
            ->orderBy('name')
            ->get(['id', 'name', 'position', 'is_primary'])
            ->map(fn (ClientContact $c) => [
                'id'         => $c->id,
                'name'       => $c->name,
                'position'   => $c->position,
                'is_primary' => $c->is_primary,
            ]);
    }

    /** @return array<string, int> */
    private function tabCounts(): array
    {
        // One pass with conditional aggregates rather than three COUNTs (§2.3).
        $row = LegalRequest::query()
            ->where('client_id', Auth::guard('client')->id())
            ->selectRaw(
                'count(*) filter (where status = ?) as awaiting,'
                .' count(*) filter (where status in (?, ?, ?)) as active,'
                .' count(*) filter (where status in (?, ?, ?)) as closed',
                [
                    LegalRequestStatus::PendingClient->value,
                    LegalRequestStatus::New->value,
                    LegalRequestStatus::InProgress->value,
                    LegalRequestStatus::UnderReview->value,
                    LegalRequestStatus::Completed->value,
                    LegalRequestStatus::Converted->value,
                    LegalRequestStatus::Cancelled->value,
                ],
            )
            ->first();

        return [
            'awaiting' => (int) $row->awaiting,
            'active'   => (int) $row->active,
            'closed'   => (int) $row->closed,
        ];
    }

    private function tab(mixed $value): ?string
    {
        return \is_string($value) && isset(self::TABS[$value]) ? $value : null;
    }

    /** @return array<int, string> */
    private function statusValues(string $tab): array
    {
        return array_map(fn (LegalRequestStatus $s) => $s->value, self::TABS[$tab]);
    }
}
