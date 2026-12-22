<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

class ClientPortalGuard
{
    public function handle(Request $request, Closure $next): Response
    {
        $client = Auth::guard('client')->user();

        if (! $client) {
            return redirect()->route('portal.login');
        }

        // Both conditions are re-checked on EVERY request, not only at login, so
        // closing a client's access takes effect immediately instead of whenever
        // their session happens to expire. Costs no extra query — this is the
        // instance the guard already resolved.
        //
        // They are two different questions and both must hold:
        //   · portal_active — «هل أُعطي هذا العميل حساباً؟», an office setting.
        //   · status        — «هل علاقتنا به قائمة اليوم؟», a fact about the file.
        // Suspending a client has to be enough on its own; requiring somebody to
        // also untick a checkbox is how the stricter of two settings gets lost.
        if (! $client->portal_active) {
            return $this->deny($request, 'بوابة العميل غير مفعّلة. تواصل مع المكتب.');
        }

        if (! $client->status->allowsPortalLogin()) {
            return $this->deny($request, 'حساب العميل موقوف. تواصل مع المكتب.');
        }

        // From here on the CLIENT is the request's identity (SEC-28). Without
        // this the default guard stays `web`, so `$request->user()` is null in
        // every portal route, and three things went wrong silently:
        //   · the throttle keyed portal requests by «domain|IP» — the SAME key
        //     as the staff login, so a client's bell could lock staff out;
        //   · the audit trail resolved its actor from `web` — nobody, or a staff
        //     member signed in on the same browser;
        //   · a policy asked about `$request->user()` would see no one.
        //
        // Restored on the way out. In production every request is a fresh
        // process, but a long-lived worker or a test that goes on to a staff
        // route must not inherit `client` as its default guard.
        $previous = Auth::getDefaultDriver();
        Auth::shouldUse('client');

        try {
            return $next($request);
        } finally {
            Auth::shouldUse($previous);
        }
    }

    /**
     * Put the client out and send them back to the login screen with a reason.
     *
     * logout(), NOT logoutCurrentDevice(): clients have a remember_token and
     * PortalLoginController passes `remember`, and only logout() cycles that
     * token. Without it the remember-me cookie silently re-authenticates them on
     * the very next request.
     *
     * Logging out is also what keeps the redirect from bouncing: an
     * authenticated client hitting the `guest:client` login route would be sent
     * on by RedirectIfAuthenticated to the STAFF dashboard.
     */
    private function deny(Request $request, string $message): RedirectResponse
    {
        // Sign out the CLIENT guard only — never invalidate() the whole session:
        // a staff member may share this browser (CLAUDE.md auth rule 4), and
        // the portal/staff logout controllers follow the same rule. The id is
        // regenerated (fixation) and the CSRF token cycled instead.
        Auth::guard('client')->logout();
        $request->session()->regenerate(true);
        $request->session()->regenerateToken();

        // Built AFTER regenerate(): withErrors() flashes at call time, so a
        // redirect assembled earlier would have its message flushed away.
        //
        // The error bag, not ->with('error', …): Portal/Login.tsx renders
        // errors.email / errors.password only — it has no flash or toast
        // surface — so a flash message would display nothing at all. Same
        // wording as the login-time rejection in PortalLoginController.
        return redirect()->route('portal.login')->withErrors(['email' => $message]);
    }
}
