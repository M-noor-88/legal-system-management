<?php

namespace App\Policies;

use App\Models\User;
use App\Support\Rbac\RoleGrants;

/**
 * Staff accounts (SEC-02). Reading is a plain permission check; every WRITE
 * also asks RoleGrants whether the target is within the actor's reach — a
 * non-super actor never touches a super account, nor one whose role carries
 * more than their own. Rules about oneself are separate abilities, because
 * "may edit this account" and "may change its role" are different questions
 * once the account is your own.
 */
class UserPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasPermission('users.viewAny');
    }

    public function view(User $user, User $target): bool
    {
        return $user->hasPermission('users.view');
    }

    public function create(User $user): bool
    {
        return $user->hasPermission('users.create');
    }

    /** The account's details — name, e-mail. Oneself included. */
    public function update(User $user, User $target): bool
    {
        return $user->hasPermission('users.update')
            && RoleGrants::canManage($user, $target);
    }

    /** Change the account's role. Never one's own. */
    public function assignRole(User $user, User $target): bool
    {
        return $this->update($user, $target) && ! $user->is($target);
    }

    /**
     * Set the account's password for its owner. Never one's own from here —
     * changing your own password asks for the current one, on the account page.
     */
    public function setPassword(User $user, User $target): bool
    {
        return $this->update($user, $target) && ! $user->is($target);
    }

    /** Switch the account on or off. Never one's own. */
    public function toggleActive(User $user, User $target): bool
    {
        return $user->hasPermission('users.toggleActive')
            && ! $user->is($target)
            && RoleGrants::canManage($user, $target);
    }

    /** See and end the account's sessions and devices. */
    public function manageSessions(User $user, User $target): bool
    {
        return $user->hasPermission('users.manageSessions')
            && RoleGrants::canManage($user, $target);
    }
}
