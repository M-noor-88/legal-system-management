<?php

namespace App\Http\Middleware;

use App\Domain\Auth\Services\DeviceSessionService;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

/**
 * SEC-03 — a switched-off staff account is out on its NEXT request, the way
 * ClientPortalGuard already treats a client.
 *
 * Before R1 `is_active` was read at the sign-in form only: an open session
 * stayed alive (the bell's polling kept refreshing it), and a "remember me"
 * cookie signed the account straight back in for up to 400 days, because the
 * recaller path never passes through LoginController.
 *
 * Resolving the `web` user here is what reads the recaller, so both paths are
 * covered by the one check. It costs nothing new: HandleInertiaRequests and the
 * `auth` middleware resolve the same user on the same request.
 */
class EnsureUserIsActive
{
    public function __construct(private readonly DeviceSessionService $sessions) {}

    public function handle(Request $request, Closure $next): Response
    {
        $guard = Auth::guard('web');
        $user  = $guard->user();

        if ($user === null || $user->is_active) {
            return $next($request);
        }

        // logout() of the web guard ALONE — it also cycles the remember token.
        // The session itself is not invalidated: a client signed in to the
        // portal on the same browser has done nothing wrong.
        $guard->logout();
        $this->sessions->revokeAll($user);
        $request->session()->regenerate();

        // A page that needs a signed-in user gets the reason; anything else
        // (the sign-in form itself, the public guide, the portal) carries on as
        // a guest — redirecting the form to itself would loop.
        if (! $request->expectsJson() && in_array('auth', $request->route()?->gatherMiddleware() ?? [], true)) {
            return redirect()->route('login')
                ->withErrors(['email' => 'حسابك غير مفعّل. تواصل مع إدارة المكتب.']);
        }

        return $next($request);
    }
}
