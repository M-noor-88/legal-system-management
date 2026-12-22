<?php

namespace App\Http\Controllers;

use Illuminate\Support\Str;
use App\Http\Controllers\Concerns\RespondsWithNotifications;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class NotificationController extends Controller
{
    use RespondsWithNotifications;

    /** The dropdown's contents — fetched when the bell opens, not with every page. */
    public function index(Request $request): JsonResponse
    {
        return $this->notificationListResponse($request->user());
    }

    public function unreadCount(Request $request): JsonResponse
    {
        return $this->unreadCountResponse($request, $request->user());
    }

    public function readAll(Request $request): RedirectResponse
    {
        $request->user()->unreadNotifications()->update(['read_at' => now()]);

        return back();
    }

    public function readOne(Request $request, string $id): RedirectResponse
    {
        // notifications.id is a uuid: a malformed id is a 404, not a 500 (DATA-09).
        abort_unless(Str::isUuid($id), 404);

        $notification = $request->user()->notifications()->findOrFail($id);
        $notification->markAsRead();

        return back();
    }
}
