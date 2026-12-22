<?php

namespace App\Models;

use App\Enums\LegalRequestSource;
use App\Enums\LegalRequestStatus;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class LegalRequest extends Model
{
    use HasFactory, HasUuids, Concerns\Audited, Concerns\ScopedVisibility;

    /**
     * Restrict a query to requests the user may see. Scope 'own' means the
     * requests assigned to them (D-04) OR any request of a company whose
     * standing legal team they sit on (`client_legal_team`) — the same
     * membership that opens the company file, so a team member is never shown
     * a company whose requests tab is mysteriously empty.
     *
     * Seeing is not working: `update`/`transition` stay assignee-only in
     * LegalRequestPolicy, so a team member reads the request and nothing more.
     *
     * NOTE: an equality predicate never matches NULL, so an UNASSIGNED request is
     * still invisible to a scope-'own' user who is not on the company's team.
     * That is why D-04 gives unassigned requests their own three-layer safety
     * net (a push notification to `advisory.requests.assign` holders, a
     * dedicated inbox filter, and a daily escalation command).
     *
     * The team is read as an uncorrelated sub-select inside the same statement
     * (served by the `client_legal_team.user_id` index), so the list stays ONE
     * query and can never answer from a stale in-request memo — an assignment
     * adds its assignee to the team mid-request.
     */
    public function scopeVisibleTo($query, User $user)
    {
        return $this->applyVisibility($query, $user, 'advisory.requests.view',
            fn ($q) => $q->where(fn ($w) => $w
                ->where('legal_requests.assigned_to', $user->id)
                ->orWhereIn('legal_requests.client_id', fn ($team) => $team
                    ->select('client_legal_team.client_id')
                    ->from('client_legal_team')
                    ->where('client_legal_team.user_id', $user->id))));
    }

    /**
     * Converted or cancelled: the company's side of the conversation is over.
     * Internal notes still go on (the office keeps its own record), but nothing
     * new is published to the company. `completed` is NOT closed in this sense —
     * a follow-up question after the answer is ordinary.
     */
    public function isClosedToCompany(): bool
    {
        return \in_array($this->status, [LegalRequestStatus::Converted, LegalRequestStatus::Cancelled], true);
    }

    /** The unassigned inbox — backed by the partial index on (created_at). */
    public function scopeUnassigned($query)
    {
        return $query->whereNull('assigned_to');
    }

    /**
     * Unowned for longer than the grace period and not yet chased (D-04, layer 3).
     *
     * `status = new` rather than "not final": assignment moves a request to
     * in_progress in the same transaction, so `new` is the ONLY live status an
     * unassigned request can hold. Anything else unassigned was withdrawn by the
     * company, and chasing somebody to assign a cancelled request is noise.
     *
     * Reads through the partial index on (created_at) WHERE assigned_to IS NULL.
     */
    public function scopeDueForEscalation($query, int $days)
    {
        return $query
            ->whereNull('assigned_to')
            ->whereNull('escalated_at')
            ->where('status', LegalRequestStatus::New->value)
            ->where('created_at', '<=', now()->subDays($days));
    }

    protected $fillable = [
        'request_number', 'client_id', 'contact_id', 'type', 'priority', 'status', 'source',
        'subject', 'description', 'requesting_department', 'assigned_to', 'requested_by',
        'due_date', 'expected_days', 'requires_client_approval',
        'approved_by', 'approved_at', 'rejection_reason', 'case_id',
        'advisory_contract_id',
    ];

    protected function casts(): array
    {
        return [
            // `type` and `priority` are DB-backed master data (lookups), stored
            // as plain strings so admin-added values stay valid — see LegalCase.
            'status'                   => LegalRequestStatus::class,
            'source'                   => LegalRequestSource::class,
            // `date:Y-m-d`, not `date` — see the comment on Task::casts(); a
            // plain date cast shifts the calendar day through UTC on the wire.
            'due_date'                 => 'date:Y-m-d',
            'approved_at'              => 'datetime',
            // Written once by EscalateUnassignedRequestJob via forceFill(), and
            // absent from $fillable on purpose — see the S7 migration.
            'escalated_at'             => 'datetime',
            'requires_client_approval' => 'boolean',
            'expected_days'            => 'integer',
        ];
    }

    public function client(): BelongsTo
    {
        return $this->belongsTo(Client::class);
    }

    public function contact(): BelongsTo
    {
        return $this->belongsTo(ClientContact::class, 'contact_id');
    }

    public function assignee(): BelongsTo
    {
        return $this->belongsTo(User::class, 'assigned_to');
    }

    public function requester(): BelongsTo
    {
        return $this->belongsTo(User::class, 'requested_by');
    }

    public function approver(): BelongsTo
    {
        return $this->belongsTo(User::class, 'approved_by');
    }

    public function case(): BelongsTo
    {
        return $this->belongsTo(LegalCase::class, 'case_id');
    }

    /**
     * The contract this request reviews (D-08). Mandatory in practice when
     * `type = contract_review` — but the invariant is held by CONSTRUCTION, not
     * by rejection: AdvisoryContractService::ensureForRequest() creates a draft
     * record when none was chosen, so no path can produce a review with nothing
     * to review. Null for every other request type.
     */
    public function advisoryContract(): BelongsTo
    {
        return $this->belongsTo(AdvisoryContract::class, 'advisory_contract_id');
    }

    /**
     * The work breakdown for this request (D-14). The completion percentage is
     * derived from these rows via withCount() — there is no stored progress
     * column, so nobody can record "90%" with no task closed.
     */
    public function tasks(): HasMany
    {
        return $this->hasMany(Task::class, 'legal_request_id');
    }

    /**
     * The request's timeline (D-12) — office comments, company comments and the
     * system entries written by every status change.
     *
     * Ordered oldest-first at the relation, because a conversation is read from
     * the top down and every caller wants the same order.
     */
    public function comments(): HasMany
    {
        return $this->hasMany(RequestComment::class)->oldest();
    }

    /** Files on this request (D-10). Private by default — see RequestAttachment. */
    public function attachments(): HasMany
    {
        return $this->hasMany(RequestAttachment::class)->latest();
    }
}
