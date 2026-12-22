<?php

namespace App\Session;

use Illuminate\Session\DatabaseSessionHandler;
use Illuminate\Support\Facades\Auth;

/**
 * Stamps `sessions.user_id` for EVERY session guard, not only the default one.
 *
 * 🔴 The bug this exists to fix: Laravel's own handler resolves the `Guard`
 * contract, which is always the DEFAULT guard — `web` here. A client
 * authenticated on the `client` guard therefore wrote a session row with
 * `user_id = NULL`, and since DeviceSessionService finds a session by
 * `where('user_id', $owner->id)`, the client's own «الأجهزة والجلسات النشطة»
 * panel read zero however many devices were signed in. The panel was not
 * broken; it was reading a column nobody had ever written for a client.
 *
 * The whole feature — the office revoking a client's device, the client seeing
 * where their account is open — rests on that one column, so it is a security
 * blind spot rather than a cosmetic gap: a session nobody can see is a session
 * nobody can revoke.
 *
 * ## Two passes, and the order is load-bearing
 *
 * FIRST, a guard that already resolved a user during THIS request. `hasUser()`
 * asks without side effects, and the answer is the identity that actually owns
 * the request: `ClientPortalGuard` resolved the client, `HandleInertiaRequests`
 * resolved the staff user.
 *
 * SECOND, and only if none did, force resolution in config order. This is
 * exactly what the framework does today, and keeping it means a request that
 * never touches auth cannot silently blank a `user_id` that used to be written.
 *
 * ⚠️ Why not force resolution first and skip the cheap pass? Because forcing
 * the `web` guard consults the remember-me cookie. On a shared office machine
 * where a staff member once ticked «تذكّرني», a CLIENT's session row would be
 * stamped with the STAFF user's id — filing the client's device under the wrong
 * account and offering it for revocation on the wrong screen. Preferring the
 * guard that is already resolved makes that unreachable.
 *
 * No recursion risk: a guard reads its key from the in-memory session Store, not
 * through this handler, and by the time the session is written the request's own
 * guard is long since resolved.
 */
class MultiGuardDatabaseSessionHandler extends DatabaseSessionHandler
{
    /**
     * The authenticated id to stamp on the row, or null for a guest session.
     */
    protected function userId()
    {
        $guards = $this->sessionGuards();

        foreach ($guards as $name) {
            $guard = Auth::guard($name);

            if (method_exists($guard, 'hasUser') && $guard->hasUser()) {
                return $guard->id();
            }
        }

        foreach ($guards as $name) {
            $id = Auth::guard($name)->id();

            if ($id !== null) {
                return $id;
            }
        }

        return null;
    }

    /**
     * Guard names backed by the session driver, in config order.
     *
     * Token guards are skipped deliberately: they carry no session to stamp, and
     * resolving one would mean parsing a bearer token on every session write.
     *
     * @return list<string>
     */
    protected function sessionGuards(): array
    {
        $guards = [];

        foreach ((array) config('auth.guards', []) as $name => $config) {
            if (($config['driver'] ?? null) === 'session') {
                $guards[] = (string) $name;
            }
        }

        return $guards;
    }
}
