<?php

namespace App\Policies;

use App\Models\Hearing;
use App\Models\User;
use App\Policies\Concerns\ScopedAuthorization;

/**
 * Scope 'own' on a hearing:
 *
 *   view                         → the hearing's lawyer, the case's responsible
 *                                  lawyer, or a member of the case team
 *                                  (the PHP twin of Hearing::scopeVisibleTo)
 *   update, cancel, addMinutes   → the hearing's lawyer or the case's
 *                                  responsible lawyer — not a team member
 */
class HearingPolicy
{
    use ScopedAuthorization;

    public function viewAny(User $user): bool
    {
        return $user->hasPermission('hearings.viewAny');
    }

    public function view(User $user, Hearing $hearing): bool
    {
        return $this->allow($user, 'hearings.view', fn () => $this->runs($user, $hearing)
            || ($hearing->caseForAccess()?->hasOnTeam($user) ?? false));
    }

    public function create(User $user): bool
    {
        return $user->hasPermission('hearings.create');
    }

    public function update(User $user, Hearing $hearing): bool
    {
        return $this->allow($user, 'hearings.update', fn () => $this->runs($user, $hearing));
    }

    public function cancel(User $user, Hearing $hearing): bool
    {
        return $this->allow($user, 'hearings.cancel', fn () => $this->runs($user, $hearing));
    }

    public function addMinutes(User $user, Hearing $hearing): bool
    {
        return $this->allow($user, 'hearings.addMinutes', fn () => $this->runs($user, $hearing));
    }

    /** The hearing's own lawyer, or the responsible lawyer of its case. */
    private function runs(User $user, Hearing $hearing): bool
    {
        return $hearing->lawyer_id === $user->id
            || ($hearing->caseForAccess()?->isLawyer($user) ?? false);
    }
}
