<?php

namespace App\Http\Controllers\Concerns;

use Illuminate\Contracts\Auth\Authenticatable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * The two notification bells — staff and portal — answer the same two questions
 * against two different guards. The logic lives here so the guards cannot drift
 * apart, which is exactly what happened to the two bell components.
 */
trait RespondsWithNotifications
{
    /** How many rows the dropdown shows. Fetched on open, never shipped with the page. */
    private const LIST_LIMIT = 20;

    /**
     * The unread badge, with a conditional-request contract.
     *
     * The count IS the state, so it doubles as the ETag — no hashing needed, and
     * two different counts can never collide the way a truncated digest could.
     *
     * ⭐ The 304 is not primarily a bandwidth saving (the COUNT query runs either
     * way; the body is ~14 bytes). It is the PACING SIGNAL: the client reads
     * "nothing changed" and doubles its polling interval, so the server is what
     * decides how often its clients come back. See lib/useUnreadCount.ts.
     */
    protected function unreadCountResponse(Request $request, Authenticatable $notifiable): JsonResponse
    {
        $count = $notifiable->unreadNotifications()->count();

        $response = response()->json(['count' => $count])
            ->setEtag((string) $count)
            // Always revalidate: a stale badge served from the browser cache
            // would defeat the whole point of asking.
            ->header('Cache-Control', 'private, no-cache');

        // Symfony strips the body and flips the status to 304 when the client's
        // If-None-Match matches. Handles weak validators and comma lists too,
        // which a hand-rolled string comparison would not.
        $response->isNotModified($request);

        return $response;
    }

    /**
     * The dropdown's contents. Deliberately NOT shared on every Inertia response
     * any more: it is read when somebody opens the bell, which is a few times a
     * day, and it was costing a query on every page load.
     */
    protected function notificationListResponse(Authenticatable $notifiable): JsonResponse
    {
        $notifications = $notifiable->notifications()
            ->latest()
            ->limit(self::LIST_LIMIT)
            ->get()
            ->map(fn ($n) => [
                'id'         => $n->id,
                'type'       => $n->type,
                'data'       => $n->data,
                'read_at'    => $n->read_at?->toISOString(),
                'created_at' => $n->created_at->toISOString(),
            ]);

        return response()->json($notifications);
    }
}
