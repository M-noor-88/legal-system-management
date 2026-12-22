<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Support\Auth\EmailAddress;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class PortalLoginController extends Controller
{
    public function showLogin(): Response
    {
        return Inertia::render('Portal/Login');
    }

    public function login(Request $request): RedirectResponse
    {
        // `Client@X.sa` is the account `client@x.sa` (SEC-29).
        EmailAddress::normaliseRequest($request);

        $credentials = $request->validate([
            'email'    => ['required', 'email'],
            'password' => ['required'],
        ]);

        if (! Auth::guard('client')->attempt($credentials, $request->boolean('remember'))) {
            throw ValidationException::withMessages([
                'email' => 'بيانات الدخول غير صحيحة.',
            ]);
        }

        $client = Auth::guard('client')->user();

        if (! $client->portal_active) {
            Auth::guard('client')->logout();
            throw ValidationException::withMessages([
                'email' => 'بوابة العميل غير مفعّلة. تواصل مع المكتب.',
            ]);
        }

        // A separate refusal with a separate message, checked even when the
        // portal switch is on: suspending a client is meant to stop them, and it
        // would not if it also required somebody to remember a second checkbox.
        // ClientPortalGuard repeats it on every request, so a client suspended
        // mid-session is put out immediately rather than at session expiry.
        if (! $client->status->allowsPortalLogin()) {
            Auth::guard('client')->logout();
            throw ValidationException::withMessages([
                'email' => 'حساب العميل موقوف. تواصل مع المكتب.',
            ]);
        }

        $request->session()->regenerate();

        return redirect()->route('portal.dashboard');
    }

    /**
     * Signs out the CLIENT guard only. The session is shared by both guards —
     * a staff member and a client may use the same browser — so it is never
     * invalidated here: that would sign the staff member out too (CLAUDE.md
     * auth rule 4). Instead the session id is regenerated (no fixation across
     * the change of identity) and the CSRF token rotated.
     */
    public function logout(Request $request): RedirectResponse
    {
        Auth::guard('client')->logout();

        $request->session()->regenerate(true);
        $request->session()->regenerateToken();

        return redirect()->route('portal.login');
    }
}
