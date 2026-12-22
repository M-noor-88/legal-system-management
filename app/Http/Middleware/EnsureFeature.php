<?php

namespace App\Http\Middleware;

use App\Support\Features;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Route-level gate for a sellable module (see App\Support\Features).
 *
 *   Route::prefix('advisory')->middleware('feature:advisory')
 *
 * 404 rather than 403: a module the office did not buy should not announce
 * itself, and «ليس لديك صلاحية» would read as a permission problem and turn
 * into a support ticket. The branded Error page renders it (bootstrap/app.php).
 *
 * The routes stay REGISTERED and are refused here, instead of being registered
 * conditionally. That keeps `route()` working from shared code and keeps the
 * `route:cache` output identical on every deployment, so the difference between
 * two customers is never a difference in the routing table.
 */
class EnsureFeature
{
    public function handle(Request $request, Closure $next, string $feature): Response
    {
        abort_unless(Features::enabled($feature), 404);

        return $next($request);
    }
}
