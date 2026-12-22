<?php

namespace App\Policies\Concerns;

use App\Models\User;
use Closure;

/**
 * Shared helper for permission-based policies with row-level scope.
 *
 * `allow()` grants access when the user holds the permission AND either the
 * grant is scoped 'all', or it is scoped 'own' and the caller confirms the
 * user owns the specific record. Ownership is defined per policy (e.g. a case's
 * lawyer_id, a task's assignee) and passed in as a boolean — or as a closure,
 * which is evaluated ONLY under scope 'own'. Ownership that needs a query (case
 * team membership) is passed as a closure, so a scope-'all' holder checking a
 * list row by row never pays for it.
 */
trait ScopedAuthorization
{
    /** @param  bool|Closure(): bool  $ownsRecord */
    protected function allow(User $user, string $permission, bool|Closure $ownsRecord = true): bool
    {
        if (! $user->hasPermission($permission)) {
            return false;
        }

        if ($user->permissionScope($permission) !== 'own') {
            return true;
        }

        return $ownsRecord instanceof Closure ? (bool) $ownsRecord() : $ownsRecord;
    }
}
