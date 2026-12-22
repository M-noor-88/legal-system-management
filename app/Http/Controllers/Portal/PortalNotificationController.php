<?php

namespace App\Http\Controllers\Portal;

use Illuminate\Support\Str;
use App\Http\Controllers\Concerns\RespondsWithNotifications;
use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

/**
 * Powers the portal notification bell. Mirrors the staff NotificationController
 * but scoped to the authenticated client guard — the shared behaviour lives in
 * RespondsWithNotifications so the two guards cannot drift apart.
 */
class PortalNotificationController extends Controller
{
    use RespondsWithNotifications;

    /**
     * New in the polling rework: the portal bell used to receive its list as an
     * Inertia shared prop on every page. Now it fetches on open, like staff.
     */
    public function index(): JsonResponse
    {
        return $this->notificationListResponse(Auth::guard('client')->user());
    }

    public function unreadCount(Request $request): JsonResponse
    {
        return $this->unreadCountResponse($request, Auth::guard('client')->user());
    }

    public function readAll(): RedirectResponse
    {
        Auth::guard('client')->user()->unreadNotifications()->update(['read_at' => now()]);

        return back();
    }

    public function readOne(string $id): RedirectResponse
    {
        // notifications.id is a uuid: a malformed id is a 404, not a 500 (DATA-09).
        abort_unless(Str::isUuid($id), 404);

        Auth::guard('client')->user()->notifications()->findOrFail($id)->markAsRead();

        return back();
    }
}
