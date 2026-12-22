<?php

namespace App\Models\Concerns;

use App\Models\User;
use Closure;
use Illuminate\Database\Eloquent\Builder;

/**
 * Row-level visibility that FAILS CLOSED (SEC-10, roadmap §2 principle 8).
 *
 * Every `scopeVisibleTo` used to filter only when the user's scope was `own`
 * and returned the query untouched otherwise — so a user who did not hold the
 * view permission at all (scope null) saw EVERY row. A role composed with
 * `x.viewAny` but not `x.view` listed the whole table.
 *
 *   scope null  → no rows      (no permission, or its module is switched off)
 *   scope 'all' → no condition
 *   scope 'own' → the model's own-record condition
 */
trait ScopedVisibility
{
    /**
     * @param  Closure(Builder): mixed  $own  narrows the query to the user's own records
     */
    protected function applyVisibility(Builder $query, User $user, string $permission, Closure $own): Builder
    {
        return match ($user->permissionScope($permission)) {
            'all'   => $query,
            'own'   => tap($query, $own),
            default => $query->whereRaw('1 = 0'),
        };
    }
}
