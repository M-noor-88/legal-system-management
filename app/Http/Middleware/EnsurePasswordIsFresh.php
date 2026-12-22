<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

/**
 * `password.fresh:{guard}` — a password somebody else set is replaced before
 * anything else opens (SEC-15, PLT-01).
 *
 * The flag is raised by every path where the password was typed by someone
 * other than its owner: the seeder, a new account, the users form, the
 * office setting a portal password. Until the owner picks their own, the
 * account reaches only its «حسابي» page — and signing out, and the bell's
 * count, so a polling tab does not bounce off a redirect every 30 seconds.
 *
 * Runs after the area's own gate (`auth` / `portal.guard`), so the account it
 * reads has already been resolved and checked; this costs no query.
 */
class EnsurePasswordIsFresh
{
    /** guard => [where the account must go, what stays open while flagged] */
    private const AREAS = [
        'web' => [
            'account.show',
            ['account.*', 'logout', 'notifications.unread-count'],
        ],
        'client' => [
            'portal.account.show',
            ['portal.account.*', 'portal.logout', 'portal.notifications.unread-count'],
        ],
    ];

    public function handle(Request $request, Closure $next, string $guard = 'web'): Response
    {
        [$target, $open] = self::AREAS[$guard];

        $account = Auth::guard($guard)->user();

        if (! $account?->must_change_password || $request->routeIs(...$open)) {
            return $next($request);
        }

        if ($request->expectsJson() && ! $request->header('X-Inertia')) {
            return response()->json(['message' => 'اختر كلمة مرور جديدة من صفحة «حسابي» للمتابعة.'], 403);
        }

        // No flash: the page itself carries the explanation, and a toast on
        // every bounced click would repeat it.
        return redirect()->route($target);
    }
}
