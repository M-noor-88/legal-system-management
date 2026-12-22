<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class LogoutController extends Controller
{
    /**
     * Signs out the `web` guard only — the mirror of the portal's logout. The
     * session is shared with the `client` guard (one browser, two areas), so
     * invalidating it would also sign out a client using the same browser
     * (CLAUDE.md auth rule 4). The id is regenerated and the CSRF token
     * rotated instead, which is what defeats session fixation.
     */
    public function staffLogout(Request $request): RedirectResponse
    {
        Auth::guard('web')->logout();

        $request->session()->regenerate(true);
        $request->session()->regenerateToken();

        return redirect()->route('login');
    }
}
