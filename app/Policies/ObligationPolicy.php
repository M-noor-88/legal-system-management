<?php

namespace App\Policies;

use App\Models\Obligation;
use App\Models\User;
use App\Policies\Concerns\ScopedAuthorization;

/**
 * Authorization for company obligations (D-13).
 *
 * «own» means «I am the one responsible» — the catalogue says so explicitly, and
 * it is the natural reading: an obligation names a person who must act, unlike a
 * contract, which names a company.
 *
 * The consequence to keep in mind: an obligation with nobody responsible is
 * invisible to every scope-'own' user, exactly as an unassigned request is. That
 * is why the list screen carries a «بلا مسؤول» figure for the managers who see
 * everything — the same problem D-04 solved for requests, in a smaller form.
 *
 * No `delete` here either: an obligation that turned out not to apply is
 * cancelled, so the record of having tracked it survives.
 */
class ObligationPolicy
{
    use ScopedAuthorization;

    public function viewAny(User $user): bool
    {
        return $user->hasPermission('advisory.obligations.viewAny');
    }

    public function view(User $user, Obligation $obligation): bool
    {
        return $this->allow($user, 'advisory.obligations.view', $this->isResponsible($user, $obligation));
    }

    public function create(User $user): bool
    {
        return $user->hasPermission('advisory.obligations.manage');
    }

    public function update(User $user, Obligation $obligation): bool
    {
        return $user->hasPermission('advisory.obligations.manage');
    }

    /**
     * Closing an obligation is where recurrence fires, so it is a `manage` act
     * rather than a `view` one — it writes a new row into next year.
     */
    public function complete(User $user, Obligation $obligation): bool
    {
        return $this->update($user, $obligation);
    }

    public function cancel(User $user, Obligation $obligation): bool
    {
        return $this->update($user, $obligation);
    }

    private function isResponsible(User $user, Obligation $obligation): bool
    {
        return $obligation->responsible_user_id === $user->id;
    }
}
