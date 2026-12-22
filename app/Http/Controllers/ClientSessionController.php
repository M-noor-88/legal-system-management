<?php

namespace App\Http\Controllers;

use App\Domain\Auth\Services\DeviceSessionService;
use App\Models\Client;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

/**
 * Ending a portal client's sessions and devices. Route-gated by
 * `permission:clients.manageSessions`. The actor is on the `web` guard, so a
 * client's (`client` guard) session can never be the actor's own — no
 * self-lockout guard is needed here.
 */
class ClientSessionController extends Controller
{
    public function __construct(private DeviceSessionService $sessions) {}

    public function destroy(Request $request, Client $client, string $session): RedirectResponse
    {
        $this->sessions->revoke($client, $session);

        activity('sessions')
            ->causedBy($request->user())
            ->performedOn($client)
            ->withProperties(['session_id' => $session])
            ->log('session.revoked');

        return back()->with('success', 'تم إنهاء جلسة العميل بنجاح.');
    }

    public function destroyAll(Request $request, Client $client): RedirectResponse
    {
        $count = $this->sessions->revokeAll($client, null);

        activity('sessions')
            ->causedBy($request->user())
            ->performedOn($client)
            ->withProperties(['count' => $count])
            ->log('sessions.revoked_all');

        return back()->with('success', "تم تسجيل خروج العميل من جميع الأجهزة ({$count}).");
    }
}
