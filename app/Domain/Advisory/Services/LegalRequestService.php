<?php

namespace App\Domain\Advisory\Services;

use App\Domain\Cases\Services\CaseService;
use App\Domain\Cases\Services\NumberGenerator;
use App\Enums\LegalRequestSource;
use App\Enums\LegalRequestStatus;
use App\Events\Advisory\LegalRequestAssigned;
use App\Events\Advisory\LegalRequestSubmitted;
use App\Events\Advisory\LegalRequestTransitioned;
use App\Events\Cases\LawyerAssignedToCase;
use App\Models\AdvisoryContract;
use App\Models\Client;
use App\Models\ClientContact;
use App\Models\ClientLegalTeam;
use App\Models\LegalCase;
use App\Models\LegalRequest;
use App\Models\Task;
use App\Models\User;
use App\Support\Concurrency\Locks;
use App\Support\Integrity\Ownership;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Business logic for advisory requests. The controller (S3) stays thin: it
 * validates and calls into here.
 *
 * transition() is the ONLY writer of `status`. Everything that moves a request
 * — assignment, submission for review, approval, rejection, cancellation and
 * (in S7) conversion to a case — goes through it, so the state machine has one
 * enforcement point instead of one per call site.
 */
class LegalRequestService
{
    /** The team role written when an assignment puts somebody on a company's legal team. */
    public const TEAM_ROLE_FROM_ASSIGNMENT = 'مسند إليه طلب';

    public function __construct(
        private RequestCommentService $comments,
        private AdvisoryContractService $contracts,
        private CaseService $cases,
    ) {}

    /**
     * The people a request may be handed to: active staff who can both open a
     * request AND work on it. Holding one without the other produces an owner
     * who cannot see their file, or one who can read it and change nothing.
     * Resolved by permission, never by role name — an admin-composed role
     * qualifies the moment it carries both keys.
     */
    public static function assignableUsers(): Builder
    {
        return User::query()
            ->withPermission('advisory.requests.view', includeSuper: true)
            ->withPermission('advisory.requests.update', includeSuper: true);
    }

    /**
     * Register a request. Always starts at `new`; if the caller supplied an
     * assignee it is applied through assign() straight after, so there is a
     * single assignment path with a single transition and a single notification
     * rather than two subtly different ones.
     *
     * @param  array<string,mixed>  $data  already validated by the caller
     */
    public function create(array $data): LegalRequest
    {
        $assignedTo = $data['assigned_to'] ?? null;
        unset($data['assigned_to']);

        // `expected_days` used to be stored and read nowhere. It now means what
        // its label says: with no explicit due date, the request is due that
        // many days after it is registered — so the due-date filters, counts and
        // the «متأخر» view cover it. An explicit due date always wins.
        if (blank($data['due_date'] ?? null) && (int) ($data['expected_days'] ?? 0) > 0) {
            $data['due_date'] = today()->addDays((int) $data['expected_days'])->toDateString();
        }

        $this->assertContactBelongsToClient($data);
        // Before ensureForRequest(), which would otherwise record a review of
        // another company's document (principle 7 — the form checks too).
        $this->assertContractBelongsToClient($data['client_id'] ?? null, $data['advisory_contract_id'] ?? null);

        // Checked BEFORE the row exists: refusing the assignee afterwards would
        // leave a registered request and a burned LR number behind the 422.
        $assignee = $assignedTo !== null ? User::findOrFail($assignedTo) : null;

        if ($assignee !== null) {
            $this->assertAssignable($assignee);
        }

        // The retry wraps the transaction, never the other way round: a failed
        // statement aborts a PostgreSQL transaction and no further statement in
        // it can succeed (25P02), so an in-transaction retry would fail thrice.
        // Set rather than left to the column default: the returned model is
        // handed straight back to the caller, and a model whose `source` is
        // null in memory but 'staff' in the database is a trap.
        $data['source'] ??= LegalRequestSource::Staff->value;

        $request = NumberGenerator::retryOnDuplicate(fn () => DB::transaction(function () use ($data) {
            // A contract review must have something to review (D-08). The link
            // is satisfied by CONSTRUCTION rather than by rejection — see
            // AdvisoryContractService::ensureForRequest — and inside this same
            // transaction, so the request and its contract record arrive
            // together or not at all.
            $data['advisory_contract_id'] = $this->contracts->ensureForRequest($data);
            unset($data['contract_title'], $data['contract_counterparty']);

            $data['request_number'] = NumberGenerator::nextLegalRequest();
            $data['status']         = LegalRequestStatus::New->value;

            $created = LegalRequest::create($data);

            // A registered review is an open review, so the contract stops being
            // a plain draft the moment the request exists.
            $this->syncContractStage($created);

            return $created;
        }));

        if ($assignee !== null) {
            return $this->assign($request, $assignee);
        }

        // Nobody owns it yet, and scope-'own' users cannot see it — tell the
        // people who can act on that (D-04, layer 1).
        event(new LegalRequestSubmitted($request));

        return $request;
    }

    /**
     * Apply an edit.
     *
     * Exists only so the contract link (D-08) has one owner across both write
     * paths: an operator who corrects a request's type to «مراجعة عقد» after the
     * fact must end up with the same guarantee as one who chose it at
     * registration. Switching the type AWAY from a review clears the link,
     * because a consultation pointing at a contract is data that means nothing —
     * the contract record itself is untouched and stays in the archive.
     *
     * `status` and `assigned_to` are not writable here: they move only through
     * transition()/assign(), so the state machine keeps one enforcement point.
     *
     * `client_id` is not writable either. A request is a company's question; moving
     * it to another company would hand that company the whole thread — every
     * comment and file the first one shared — through its portal. Posting the
     * same id back is tolerated (the edit form does), a different one is refused.
     *
     * @param  array<string,mixed>  $data  already validated by the caller
     */
    public function update(LegalRequest $request, array $data): LegalRequest
    {
        unset($data['status'], $data['assigned_to']);

        if (\array_key_exists('client_id', $data)) {
            if ((string) $data['client_id'] !== (string) $request->client_id) {
                throw ValidationException::withMessages([
                    'client_id' => 'لا يمكن نقل الطلب إلى عميل آخر بعد تسجيله',
                ]);
            }

            unset($data['client_id']);
        }

        // Always the STORED client: the posted one is gone by now, and the old
        // `$data + [...]` let a posted client_id win the comparison.
        $this->assertContactBelongsToClient([
            'contact_id' => $data['contact_id'] ?? null,
            'client_id'  => $request->client_id,
        ]);
        $this->assertContractBelongsToClient($request->client_id, $data['advisory_contract_id'] ?? null);

        NumberGenerator::retryOnDuplicate(fn () => DB::transaction(function () use ($request, $data) {
            $this->lock($request);

            abort_if(
                $request->status->isFinal(),
                422,
                'لا يمكن تعديل طلب في حالة نهائية ('.$request->status->label().')',
            );

            // The flag decides where the review goes next. Once the company has
            // been asked, switching it off would let the office complete a
            // request the company is still deciding on.
            if (
                \array_key_exists('requires_client_approval', $data)
                && (bool) $data['requires_client_approval'] !== (bool) $request->requires_client_approval
                && $request->status === LegalRequestStatus::PendingClient
            ) {
                throw ValidationException::withMessages([
                    'requires_client_approval' => 'لا يمكن تغيير شرط اعتماد الشركة بعد إرسال الطلب لاعتمادها',
                ]);
            }

            $previousContractId = $request->advisory_contract_id;

            $data['advisory_contract_id'] = $this->contracts->ensureForRequest(
                $data + [
                    'client_id'            => $request->client_id,
                    'advisory_contract_id' => $previousContractId,
                ],
            );

            unset($data['contract_title'], $data['contract_counterparty']);

            $request->update($data);

            // Both sides: the contract this request now belongs to, and the one
            // it just left. Re-pointing a review without recomputing the old
            // contract would leave it claiming a review it no longer has.
            $this->syncContractStage($request);

            if ($previousContractId !== null && $previousContractId !== $request->advisory_contract_id) {
                $this->syncContractStage($request, $previousContractId);
            }
        }));

        return $request;
    }

    /**
     * Assign (or reassign) a request. A `new` request also starts moving, since
     * "assigned but still new" is a state nobody wants to interpret.
     */
    public function assign(LegalRequest $request, User $assignee): LegalRequest
    {
        $this->assertAssignable($assignee);

        DB::transaction(function () use ($request, $assignee) {
            // Checked on the LOCKED copy: a request cancelled or converted a
            // second ago must not be reopened by an assignment from a stale page.
            $this->lock($request);

            abort_if(
                $request->status->isFinal(),
                422,
                'لا يمكن إسناد طلب في حالة نهائية ('.$request->status->label().')',
            );

            // A second click would otherwise write a second timeline line and
            // send a second "assigned to you" for an assignment that already holds.
            abort_if(
                $request->assigned_to === $assignee->id,
                422,
                'الطلب مسند بالفعل إلى هذا المستخدم',
            );

            $request->update(['assigned_to' => $assignee->id]);

            if ($request->status === LegalRequestStatus::New) {
                $this->applyTransition($request, LegalRequestStatus::InProgress);
            }

            $this->ensureOnLegalTeam($request, $assignee);

            // Internal: who inside the firm holds the file is the firm's own
            // business, and a company reading "reassigned three times" would
            // draw a conclusion the record does not support.
            $this->comments->system(
                $request,
                $assignee,
                "أُسند الطلب إلى {$assignee->name}",
                internal: true,
            );
        });

        event(new LegalRequestAssigned($request, $assignee));

        return $request;
    }

    /**
     * The single gate for every status change.
     *
     * $context keys:
     *   'actor'   User|Client — who performed it. A Client when the company acts
     *                           from the portal (approve / return / withdraw).
     *   'reason'  string      — mandatory when a review sends the request back to work
     *   'contact' string      — the representative who acted, for a portal action (D-11)
     */
    public function transition(LegalRequest $request, LegalRequestStatus $to, array $context = []): LegalRequest
    {
        // The system comment is written INSIDE the transaction, not after it. If
        // it were outside, a failure between the two would leave a request whose
        // status changed with nothing in the record saying why — and the reason
        // is the only part of a rejection that survives a second rejection.
        //
        // Every check runs on the LOCKED row (principle 2). The model the route
        // handed in may be seconds stale: two clicks on «اعتماد» both read
        // `under_review` from their own copies, and only the lock tells the
        // second one that the first has already moved it.
        $from = DB::transaction(function () use ($request, $to, $context) {
            $this->lock($request);

            $from = $request->status;

            abort_unless(
                $from->canTransitionTo($to),
                422,
                "لا يمكن نقل الطلب من [{$from->label()}] إلى [{$to->label()}]",
            );

            $this->assertTargetInvariants($request, $from, $to, $context);

            $this->applyTransition($request, $to, $context);

            $this->comments->system(
                $request,
                $context['actor'] ?? null,
                $this->systemLine($request, $from, $to, $context),
                $this->systemIsInternal($to, $context['actor'] ?? null),
                $context['contact'] ?? null,
            );

            return $from;
        });

        event(new LegalRequestTransitioned(
            $request,
            $from,
            $to,
            $context['actor'] ?? null,
            $context['reason'] ?? null,
        ));

        return $request;
    }

    /**
     * The request escalated into litigation: open a case from it (D-07, requirement 11).
     *
     * ONE column carries the link — `legal_requests.case_id` — and the request's
     * status tells its two meanings apart: `converted` means this case was born
     * from this request; anything else means advisory work inside a case that
     * already existed. Which is exactly why a request that already points at a
     * case cannot be converted: the work belongs inside that case, and a second
     * case would split one dispute across two files.
     *
     * The request is NOT deleted. It stays the record of where the case came
     * from, keeps its own timeline, and keeps counting in the advisory report.
     *
     * @param  array<string,mixed>  $caseData  already validated by the caller (no client_id)
     */
    public function convertToCase(LegalRequest $request, array $caseData, User $actor): LegalCase
    {
        $case = DB::transaction(function () use ($request, $caseData, $actor) {
            // Lock FIRST, then guard, then the first write. Two operators who
            // press «تحويل» together both hold a model reading case_id = null;
            // only the locked re-read tells the second that the first already
            // opened the case — and it does so before CaseService::open() has
            // drawn a number, so the refused attempt burns nothing.
            $this->lock($request);

            // The message names no case number on purpose. abort_if() evaluates
            // ALL its arguments eagerly, so `$request->case?->case_number` here
            // would load the relation — resolving it to null, and CACHING that
            // null — on the path where there is no case yet. Everything
            // downstream that reads `$request->case` would then get null however
            // many times case_id is set.
            abort_if(
                $request->case_id !== null,
                422,
                'هذا الطلب مرتبط بقضية قائمة — العمل يتم داخلها',
            );

            abort_unless(
                $request->status->canTransitionTo(LegalRequestStatus::Converted),
                422,
                "لا يمكن تحويل طلب في حالة [{$request->status->label()}] إلى قضية",
            );

            // The client is the request's, never the form's: converting a
            // request must not be a way to open a case for somebody else.
            $case = $this->cases->open($caseData + ['client_id' => $request->client_id]);

            $this->copyAttachmentsToCase($request, $case);

            // Open work follows the work. BOTH links stay (D-14): the request
            // remains the origin record, the case becomes where the job is
            // finished. One UPDATE — never a loop over tasks.
            Task::where('legal_request_id', $request->id)
                ->whereNull('case_id')
                ->update(['case_id' => $case->id]);

            // case_id FIRST: assertTargetInvariants() refuses `converted` while
            // it is null, which is what makes this one indivisible step rather
            // than a request that claims a case it has not got.
            $request->update(['case_id' => $case->id]);

            // Hand the relation the object we already hold. Setting the foreign
            // key does not populate the relation, so the timeline line and the
            // notification would otherwise each pay a lazy load — or, worse,
            // read a null cached by an earlier access.
            $request->setRelation('case', $case);

            $this->transition($request, LegalRequestStatus::Converted, ['actor' => $actor]);

            return $case;
        });

        // After the commit. The listener reads the case, and inside the
        // transaction it would be reading a row no other connection can see.
        if ($case->lawyer !== null) {
            event(new LawyerAssignedToCase($case, $case->lawyer));
        }

        return $case;
    }

    /**
     * Copy — not move — the request's files into the new case's documents.
     *
     * Copied because the request survives conversion and its timeline has to
     * stay readable: two rows sharing one `file_path` would mean deleting either
     * one empties the other. The duplicated bytes are the cheap half of that trade.
     *
     * @return array{copied:int, skipped:int}
     */
    private function copyAttachmentsToCase(LegalRequest $request, LegalCase $case): array
    {
        $disk    = Storage::disk(RequestAttachmentService::DISK);
        $copied  = 0;
        $skipped = 0;

        foreach ($request->attachments()->get() as $attachment) {
            // The disk is declared 'throw' => false, so copying a file that is
            // not there succeeds silently and leaves a document row pointing at
            // nothing — a download that streams an empty 200. Worse than a file
            // that did not come across, because it looks like it did.
            if (! $disk->exists($attachment->file_path)) {
                $skipped++;

                continue;
            }

            // A fresh random name rather than the source basename: same shape as
            // Laravel's hashName(), and no chance two attachments collide inside
            // the case folder.
            $target = "documents/{$case->id}/".Str::random(40)
                .($attachment->file_type ? '.'.$attachment->file_type : '');

            if (! $disk->copy($attachment->file_path, $target)) {
                $skipped++;

                continue;
            }

            $case->documents()->create([
                'uploaded_by' => $attachment->uploaded_by_user_id,
                'name'        => $this->stripExtension($attachment->name, $attachment->file_type),
                'file_path'   => $target,
                'file_type'   => $attachment->file_type,
                'file_size'   => $attachment->file_size,
                'is_client_upload' => $attachment->uploaded_by_client_id !== null,
                // ⭐ The two flags are OPPOSITE in meaning, not the same flag under
                // two names: an INTERNAL attachment is an UNSHARED document. Copy
                // the value across unchanged and every internal draft the office
                // wrote becomes visible to the company the moment a request
                // becomes a case.
                'is_shared_with_client' => ! $attachment->is_internal,
            ]);

            $copied++;
        }

        return ['copied' => $copied, 'skipped' => $skipped];
    }

    /**
     * Drop a trailing ".pdf" from a display name when file_type already says pdf.
     *
     * The two systems disagree, and this is where they meet. A request attachment
     * falls back to the uploaded filename, which carries the extension;
     * DocumentController::download appends `.{file_type}` UNCONDITIONALLY. Copy
     * the name verbatim and every converted file downloads as «عقد.pdf.pdf».
     */
    private function stripExtension(string $name, ?string $extension): string
    {
        if ($extension === null || $extension === '') {
            return $name;
        }

        $suffix = '.'.mb_strtolower($extension);

        return str_ends_with(mb_strtolower($name), $suffix)
            ? mb_substr($name, 0, mb_strlen($name) - mb_strlen($suffix))
            : $name;
    }

    /**
     * Invariants the transition table alone cannot express — each one describes
     * a state that is reachable on paper but meaningless in the domain.
     */
    private function assertTargetInvariants(
        LegalRequest $request,
        LegalRequestStatus $from,
        LegalRequestStatus $to,
        array $context,
    ): void {
        // `requires_client_approval` is what decides whether internal review
        // continues to the company or completes on the spot (D-05). Routing a
        // request to the company when the flag is off would make the flag a lie.
        abort_if(
            $to === LegalRequestStatus::PendingClient && ! $request->requires_client_approval,
            422,
            'هذا الطلب لا يتطلب اعتماد الشركة — لا يمكن إرساله لاعتمادها',
        );

        // The company answers `pending_client` from the portal, and only from
        // there. With the portal switched off nobody can end that wait, so the
        // request would sit in it permanently. Refuse and say why, rather than
        // build a dead end and let somebody discover it a week later.
        abort_if(
            $to === LegalRequestStatus::PendingClient && ! $request->client?->portal_active,
            422,
            'بوابة هذا العميل غير مفعّلة — فعّلها أولاً أو اعتمد الطلب داخلياً',
        );

        // The other half of the same flag (D-05): when the company's approval is
        // required AND the company can give it, the internal sign-off continues
        // to the company — it does not end the request. Completing straight from
        // `under_review` would make the flag a lie in the other direction.
        //
        // With the portal off the flag cannot be honoured (the rule above refuses
        // `pending_client`), so internal completion stays the way out — the same
        // fallback that rule's own message offers.
        abort_if(
            $to === LegalRequestStatus::Completed
                && $from === LegalRequestStatus::UnderReview
                && $request->requires_client_approval
                && ! (($context['actor'] ?? null) instanceof Client)
                && (bool) $request->client?->portal_active,
            422,
            'هذا الطلب يتطلب اعتماد الشركة — أرسله لاعتمادها بدلاً من إنجازه داخلياً',
        );

        // There is no such thing as a converted request without a case. The
        // case must already be linked, which is what makes convertToCase() (S7)
        // a single transaction: create the case, link it, then transition.
        abort_if(
            $to === LegalRequestStatus::Converted && $request->case_id === null,
            422,
            'لا يمكن اعتبار الطلب محوّلاً قبل ربطه بقضية',
        );

        // Coming back from either review stage IS the rejection path (D-05).
        // Rejection is rework, not an end state, so the reason is what survives
        // — recorded here, and additionally as a system comment from S5.
        if ($this->isRejection($from, $to) && blank($context['reason'] ?? null)) {
            throw ValidationException::withMessages([
                'rejection_reason' => 'سبب الرفض مطلوب لإعادة الطلب إلى التنفيذ',
            ]);
        }
    }

    /** Writes the new status plus whatever that particular target implies. */
    private function applyTransition(LegalRequest $request, LegalRequestStatus $to, array $context = []): void
    {
        $attributes = ['status' => $to->value];

        if ($this->isRejection($request->status, $to)) {
            $attributes['rejection_reason'] = $context['reason'];
            // The previous approval no longer describes this request.
            $attributes['approved_by'] = null;
            $attributes['approved_at'] = null;
        }

        if ($to === LegalRequestStatus::Completed) {
            // The actor may be a Client approving from the portal, and
            // approved_by is a foreign key on `users`. It stays null in that
            // case and `approved_at` carries the fact: approved, by nobody on
            // staff. The screen reads the pair and says «باعتماد الشركة»; the
            // representative's name lives in the system comment.
            $actor = $context['actor'] ?? null;

            $attributes['approved_by']      = $actor instanceof User ? $actor->id : null;
            $attributes['approved_at']      = now();
            $attributes['rejection_reason'] = null;
        }

        $request->update($attributes);

        // Every status change reaches here — transition() AND assign(), which
        // starts a `new` request moving without going through transition().
        // This is the ONLY choke point both paths share, which is why the
        // contract derivation hangs off it rather than off an event: an event
        // listener on LegalRequestTransitioned would miss assignment entirely,
        // and assignment is the commonest way a review actually begins.
        //
        // Synchronous, inside the caller's transaction, deliberately. The point
        // of D-08 is that the two records never contradict each other, and a
        // queued listener leaves a window in which they do.
        $this->syncContractStage($request);
    }

    /**
     * Recompute the stage of the contract this request belongs to (D-08).
     *
     * Costs nothing at all for the vast majority of requests — consultations,
     * notices and opinions carry no contract, and the id is read off the model
     * already in memory.
     */
    private function syncContractStage(LegalRequest $request, ?string $contractId = null): void
    {
        $contractId ??= $request->advisory_contract_id;

        if ($contractId === null) {
            return;
        }

        $contract = AdvisoryContract::find($contractId);

        if ($contract !== null) {
            $this->contracts->deriveStage($contract);
        }
    }

    private function isRejection(LegalRequestStatus $from, LegalRequestStatus $to): bool
    {
        return $to === LegalRequestStatus::InProgress
            && \in_array($from, [LegalRequestStatus::UnderReview, LegalRequestStatus::PendingClient], true);
    }

    /**
     * The line written to the timeline for this transition.
     *
     * A rejection carries its reason into the body, which is the whole point:
     * `rejection_reason` holds only the latest one, so without this a second
     * round of review erases the first round's feedback.
     *
     * @param  array<string,mixed>  $context
     */
    private function systemLine(
        LegalRequest $request,
        LegalRequestStatus $from,
        LegalRequestStatus $to,
        array $context,
    ): string {
        $byClient = ($context['actor'] ?? null) instanceof Client;
        $reason   = $context['reason'] ?? null;

        return match (true) {
            $to === LegalRequestStatus::UnderReview   => 'أُرسل الطلب للمراجعة الداخلية',
            $to === LegalRequestStatus::PendingClient => 'أُرسل الطلب لاعتماد الشركة',
            $to === LegalRequestStatus::Completed     => $byClient
                ? 'اعتمدت الشركة الطلب — أصبح منجزاً'
                : 'اعتُمد الطلب داخلياً — أصبح منجزاً',
            $this->isRejection($from, $to)            => ($byClient
                ? 'أعادت الشركة الطلب للتنفيذ'
                : 'أُعيد الطلب للتنفيذ').' — السبب: '.$reason,
            $to === LegalRequestStatus::Cancelled     => $byClient
                ? 'سحبت الشركة الطلب'
                : 'أُلغي الطلب',
            // convertToCase() sets case_id inside the same transaction and
            // before calling transition(), so the number is always available.
            $to === LegalRequestStatus::Converted     => 'حُوّل الطلب إلى القضية '
                .($request->case?->case_number ?? ''),
            default                                   => "تغيّرت حالة الطلب إلى «{$to->label()}»",
        };
    }

    /**
     * Whether the company sees this entry.
     *
     * The rule is "does it concern them": being asked to approve, and the answer
     * they themselves gave, obviously do. Internal review traffic does not — and
     * an internal rejection reason least of all, since it is written about a
     * colleague's work and phrased accordingly.
     *
     * `Converted` is on the visible side, and it is the one entry the company
     * most needs: its portal already shows the request as «تحوّل إلى قضية» and
     * lists the case under /portal/cases, so hiding the line that says so leaves
     * a timeline that stops mid-sentence on the single most consequential event
     * in the request's life.
     */
    private function systemIsInternal(LegalRequestStatus $to, ?Model $actor): bool
    {
        if ($actor instanceof Client) {
            return false;
        }

        return ! \in_array($to, [
            LegalRequestStatus::PendingClient,
            LegalRequestStatus::Completed,
            LegalRequestStatus::Cancelled,
            LegalRequestStatus::Converted,
        ], true);
    }

    /**
     * Re-read the request under `SELECT … FOR UPDATE` and make the caller's model
     * BE that row, so every later check and write sees the locked state and the
     * caller's object comes back current. Must run inside the writing transaction.
     */
    private function lock(LegalRequest $request): void
    {
        $locked = Locks::fresh($request);

        $request->setRawAttributes($locked->getAttributes(), true);

        // A relation loaded from the stale copy may now point at the wrong row.
        foreach (['case' => 'case_id', 'assignee' => 'assigned_to', 'contact' => 'contact_id'] as $relation => $key) {
            if ($request->relationLoaded($relation) && $request->getRelation($relation)?->getKey() !== $request->{$key}) {
                $request->unsetRelation($relation);
            }
        }
    }

    /**
     * The assignee must be able to open the request AND work on it — see
     * assignableUsers(). Refused as a field error, so the picker shows it.
     */
    private function assertAssignable(User $assignee): void
    {
        if (! self::assignableUsers()->whereKey($assignee->id)->exists()) {
            throw ValidationException::withMessages([
                'assigned_to' => 'المستخدم المختار لا يملك صلاحية فتح الطلبات القانونية وتنفيذها',
            ]);
        }
    }

    /**
     * Whoever holds a company's request joins that company's legal team.
     *
     * Without it the two scopes disagree: the adviser works the request but
     * cannot open the company file it belongs to (`advisory.companies.view` 'own'
     * is team membership). Individuals have no legal file, hence no team.
     *
     * insertOrIgnore — `ON CONFLICT DO NOTHING` — rather than firstOrCreate: a
     * concurrent add from the team screen would otherwise raise 23505 and abort
     * the whole assignment transaction. An existing member keeps their role.
     */
    private function ensureOnLegalTeam(LegalRequest $request, User $assignee): void
    {
        $type = $request->relationLoaded('client')
            ? $request->client?->type
            : Client::whereKey($request->client_id)->value('type');

        if ($type !== 'company') {
            return;
        }

        ClientLegalTeam::query()->insertOrIgnore([
            'id'           => (string) Str::orderedUuid(),
            'client_id'    => $request->client_id,
            'user_id'      => $assignee->id,
            'role_in_team' => self::TEAM_ROLE_FROM_ASSIGNMENT,
            'created_at'   => now(),
            'updated_at'   => now(),
        ]);

        // The per-request memo would otherwise answer from before the insert.
        $assignee->forgetLegalTeamMemo();

        $actor = Auth::guard('web')->user();

        if ($actor instanceof User && $actor->id === $assignee->id) {
            $actor->forgetLegalTeamMemo();
        }
    }

    /**
     * An existing contract chosen for a review must be THIS client's (principle
     * 7). Checked before ensureForRequest() links it.
     */
    private function assertContractBelongsToClient(?string $clientId, mixed $contractId): void
    {
        if ($contractId === null || $contractId === '') {
            return;
        }

        $contract = Str::isUuid((string) $contractId) ? AdvisoryContract::find($contractId) : null;

        if ($contract === null) {
            throw ValidationException::withMessages([
                'advisory_contract_id' => 'السجل المرتبط لا يخص هذا العميل.',
            ]);
        }

        Ownership::assertSameClient($clientId, ['advisory_contract_id' => $contract]);
    }

    /**
     * A contact is a representative OF a specific company. Accepting one from
     * another company would attribute a request to a stranger and surface that
     * stranger's name to the client — the portal form (S5) posts this id, so
     * the check belongs on the server, not in the form.
     *
     * @param  array<string,mixed>  $data
     */
    private function assertContactBelongsToClient(array $data): void
    {
        $contactId = $data['contact_id'] ?? null;

        if ($contactId === null) {
            return;
        }

        $belongs = ClientContact::where('id', $contactId)
            ->where('client_id', $data['client_id'] ?? null)
            ->exists();

        if (! $belongs) {
            throw ValidationException::withMessages([
                'contact_id' => 'الممثل المختار لا يتبع هذه الشركة',
            ]);
        }
    }
}
