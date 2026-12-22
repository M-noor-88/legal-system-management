<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Route-level authorization by permission key. Passes when the authenticated
 * staff user holds ANY of the given permissions (OR semantics), mirroring how
 * the old `role:a,b` middleware treated its comma-separated roles.
 *
 *   Route::middleware('permission:reports.financial')
 *   Route::middleware('permission:users.manageSessions')
 */
class EnsurePermission
{
    public function handle(Request $request, Closure $next, string ...$permissions): Response
    {
        $user = $request->user();

        $allowed = $user !== null && collect($permissions)->contains(
            fn (string $permission) => $user->hasPermission($permission)
        );

        if (! $allowed) {
            abort(403, 'غير مصرح لك بالوصول.');
        }

        return $next($request);
    }
}
