<?php

namespace App\Policies;

use App\Models\LegalRequest;
use App\Models\User;
use App\Policies\Concerns\ScopedAuthorization;

/**
 * Authorization for advisory requests (D-04).
 *
 * Note what is NOT here: `delete`. The permission catalogue defines no
 * `advisory.requests.delete`, on purpose — a request is a record of work
 * requested by a client, so it is cancelled (a status), never erased.
 */
class LegalRequestPolicy
{
    use ScopedAuthorization;

    public function viewAny(User $user): bool
    {
        return $user->hasPermission('advisory.requests.viewAny');
    }

    /**
     * Reading follows LegalRequest::scopeVisibleTo exactly: under scope 'own' the
     * assignee, or a member of the company's standing legal team. Downloading a
     * file and reading the timeline ride on this ability.
     */
    public function view(User $user, LegalRequest $request): bool
    {
        return $this->allow($user, 'advisory.requests.view', fn () => $this->isOwner($user, $request)
            || \in_array($request->client_id, $user->legalTeamClientIds(), true));
    }

    public function create(User $user): bool
    {
        return $user->hasPermission('advisory.requests.create');
    }

    public function update(User $user, LegalRequest $request): bool
    {
        return $this->allow($user, 'advisory.requests.update', $this->isOwner($user, $request));
    }

    /** Assigning is never scoped: an unassigned request has no owner to be. */
    public function assign(User $user, LegalRequest $request): bool
    {
        return $user->hasPermission('advisory.requests.assign');
    }

    /**
     * Internal sign-off. Unscoped by design — separation of duties is enforced
     * by ROLE, not by row (D-04): the adviser role simply does not hold this
     * key, so it cannot approve its own output. A per-row "approver ≠ assignee"
     * rule was considered and rejected: it paralyses small firms where the
     * manager works the requests personally.
     */
    public function approve(User $user, LegalRequest $request): bool
    {
        return $user->hasPermission('advisory.requests.approve');
    }

    public function convert(User $user, LegalRequest $request): bool
    {
        return $user->hasPermission('advisory.requests.convert');
    }

    /*
     | ── Timeline and files ───────────────────────────────────────────────────
     |
     | None of these has its own permission key, and that is a decision rather
     | than an omission. The catalogue is a CLOSED set that maps 1:1 to features
     | a role can be composed from; "may write a comment" is not a feature an
     | admin would ever grant separately from "may open the request". Inventing
     | keys for it would cost an install migration and a blueprint change per
     | key, and hand admins a permission matrix nobody can reason about.
     */

    /** Whoever may read the request may discuss it — including the secretary,
     *  whose job is precisely to log what the company said on the phone.
     *
     *  Under scope 'own' that means the ASSIGNEE, not every legal-team member:
     *  team membership grants reading the company's requests (see view()), and
     *  a comment can reach the company's portal — writing on a colleague's
     *  request is the colleague's call. Unchanged from before the team widening. */
    public function comment(User $user, LegalRequest $request): bool
    {
        return $this->allow($user, 'advisory.requests.view', $this->isOwner($user, $request));
    }

    /** Uploading is additive, and a new file is private by default (D-10),
     *  so nothing reaches the company by the act of attaching alone. Same
     *  audience as comment(). */
    public function attach(User $user, LegalRequest $request): bool
    {
        return $this->comment($user, $request);
    }

    /** Publishing a file to the company is a professional judgement about the
     *  work product, so it belongs to whoever is doing the work, not to whoever
     *  can see it. */
    public function shareAttachment(User $user, LegalRequest $request): bool
    {
        return $this->update($user, $request);
    }

    /**
     * Deleting is destructive, so it needs `update` — with one exception: the
     * person who uploaded the wrong file must be able to take it back without
     * finding somebody senior first.
     */
    public function deleteAttachment(User $user, LegalRequest $request, ?string $uploaderId = null): bool
    {
        return $this->update($user, $request) || ($uploaderId !== null && $uploaderId === $user->id);
    }

    /**
     * Ownership is the ASSIGNEE only — narrower than a task, which also counts
     * its creator. `requested_by` is often a secretary logging the request on
     * someone's behalf; that does not make it theirs to work on.
     */
    private function isOwner(User $user, LegalRequest $request): bool
    {
        return $request->assigned_to === $user->id;
    }
}
