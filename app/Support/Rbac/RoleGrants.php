<?php

namespace App\Support\Rbac;

use App\Models\Role;
use App\Models\User;
use Illuminate\Support\Collection;

/**
 * Who may hand out which role, and whose account they may touch (SEC-02).
 *
 * Managing users must never be a way to GAIN power. The rule, in two parts:
 *
 *  · A super account grants every role and manages every account.
 *  · Anyone else grants only a non-super role whose every permission they hold
 *    themselves, at a scope no wider than their own (`own` never grants `all`),
 *    and touches only an account whose CURRENT role they could have granted —
 *    otherwise "reset the password of the stronger account" is the same
 *    escalation through a side door.
 *
 * Both sides are measured with `Role::effectiveMap()`, the reader behind every
 * permission check, so a module switched off for this deployment counts the
 * same way on both sides of the comparison.
 */
final class RoleGrants
{
    /** @return Collection<int, Role> the roles the actor may hand out, in display order */
    public static function grantableBy(User $actor): Collection
    {
        $roles = Role::query()->orderBy('sort_order')->orderBy('label')->get();

        if ($actor->isSuperAdmin()) {
            return $roles;
        }

        $mine = $actor->permissionsMap()['perms'];

        return $roles
            ->filter(fn (Role $role) => self::within(Role::effectiveMap($role->key), $mine))
            ->values();
    }

    /** May the actor give this role to somebody? */
    public static function canGrant(User $actor, string $roleKey): bool
    {
        return $actor->isSuperAdmin()
            || self::within(Role::effectiveMap($roleKey), $actor->permissionsMap()['perms']);
    }

    /** May the actor change this account at all (its role, password, activation, e-mail)? */
    public static function canManage(User $actor, User $target): bool
    {
        return $actor->isSuperAdmin()
            || self::within($target->permissionsMap(), $actor->permissionsMap()['perms']);
    }

    /**
     * May the actor compose a role out of these grants (the roles matrix)?
     * The same ceiling as handing a role out: every key held by the actor, at
     * a scope no wider than their own. A super account composes anything.
     *
     * @param  array<string, string>  $grants  permission key => normalised scope
     */
    public static function canCompose(User $actor, array $grants): bool
    {
        return $actor->isSuperAdmin()
            || self::within(['super' => false, 'perms' => $grants], $actor->permissionsMap()['perms']);
    }

    /**
     * @param  array{super: bool, perms: array<string, string>}  $role
     * @param  array<string, string>  $mine
     */
    private static function within(array $role, array $mine): bool
    {
        if ($role['super']) {
            return false;
        }

        foreach ($role['perms'] as $key => $scope) {
            $held = $mine[$key] ?? null;

            if ($held === null || ($held === 'own' && $scope === 'all')) {
                return false;
            }
        }

        return true;
    }
}
