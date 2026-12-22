<?php

namespace App\Http\Controllers;

use App\Domain\Auth\Services\DeviceSessionService;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

/**
 * Ending a staff user's sessions and devices. Route-gated by
 * `permission:users.manageSessions`, and policy-gated by
 * UserPolicy::manageSessions, which also keeps a non-super actor away from an
 * account stronger than their own (RoleGrants).
 */
class UserSessionController extends Controller
{
    public function __construct(private DeviceSessionService $sessions) {}

    public function destroy(Request $request, User $user, string $session): RedirectResponse
    {
        $this->authorize('manageSessions', $user);

        // Never let an admin lock themselves out of the session they're using.
        if ($user->is($request->user()) && $session === $request->session()->getId()) {
            return back()->with('error', 'لا يمكن إنهاء جلستك الحالية من هنا.');
        }

        $this->sessions->revoke($user, $session);

        activity('sessions')
            ->causedBy($request->user())
            ->performedOn($user)
            ->withProperties(['session_id' => $session])
            ->log('session.revoked');

        return back()->with('success', 'تم إنهاء الجلسة بنجاح.');
    }

    public function destroyAll(Request $request, User $user): RedirectResponse
    {
        $this->authorize('manageSessions', $user);

        // When acting on their own account, keep the admin's current session alive.
        $except = $user->is($request->user()) ? $request->session()->getId() : null;

        $count = $this->sessions->revokeAll($user, $except);

        activity('sessions')
            ->causedBy($request->user())
            ->performedOn($user)
            ->withProperties(['count' => $count])
            ->log('sessions.revoked_all');

        return back()->with('success', "تم تسجيل الخروج من جميع الأجهزة ({$count}).");
    }
}
