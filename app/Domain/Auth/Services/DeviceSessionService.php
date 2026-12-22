<?php

namespace App\Domain\Auth\Services;

use App\Support\DeviceParser;
use Illuminate\Contracts\Auth\Authenticatable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Reads and revokes rows from the database `sessions` table for any
 * authenticatable owner (staff `User` or portal `Client`). Both guards share
 * the one table; owners are distinguished purely by their globally-unique UUID
 * in `sessions.user_id`, so a plain `where('user_id', …)` is unambiguous.
 */
class DeviceSessionService
{
    /**
     * Active sessions for an account, newest first. Only sessions still within
     * the configured lifetime are returned, so stale rows that garbage
     * collection hasn't pruned aren't shown as live devices.
     *
     * @return array<int, array<string, mixed>>
     */
    public function forOwner(Authenticatable $owner, ?string $currentId = null): array
    {
        $cutoff = now()->subMinutes((int) config('session.lifetime', 120))->getTimestamp();

        return DB::table('sessions')
            ->where('user_id', $owner->getAuthIdentifier())
            ->where('last_activity', '>=', $cutoff)
            ->orderByDesc('last_activity')
            ->get()
            ->map(function ($row) use ($currentId): array {
                $device = DeviceParser::parse($row->user_agent);

                return [
                    'id'              => $row->id,
                    'ip_address'      => $row->ip_address ?: '—',
                    'browser'         => $device['browser'],
                    'platform'        => $device['platform'],
                    'device_type'     => $device['device_type'],
                    'is_current'      => $currentId !== null && $row->id === $currentId,
                    'last_active_iso' => Carbon::createFromTimestamp($row->last_activity)->toISOString(),
                ];
            })
            ->all();
    }

    /**
     * Revoke a single session row scoped to its owner. True if a row was removed.
     *
     * The remember token is cycled too (SEC-04): deleting the row alone left
     * that device's "remember me" cookie able to sign it straight back in. The
     * token is ONE per account, so every remembered device of the account has
     * to sign in again — the price of making "end this device" mean it, and
     * the screen that offers the button says so.
     */
    public function revoke(Authenticatable $owner, string $sessionId): bool
    {
        $deleted = DB::table('sessions')
            ->where('user_id', $owner->getAuthIdentifier())
            ->where('id', $sessionId)
            ->delete() > 0;

        $this->cycleRememberToken($owner);

        return $deleted;
    }

    /**
     * Revoke every session for the owner (optionally keeping one), and cycle the
     * remember_token so any "remember me" cookie can't silently re-authenticate
     * the account afterward. Returns the number of sessions deleted.
     */
    public function revokeAll(Authenticatable $owner, ?string $exceptId = null): int
    {
        $deleted = DB::table('sessions')
            ->where('user_id', $owner->getAuthIdentifier())
            ->when($exceptId !== null, fn ($q) => $q->where('id', '!=', $exceptId))
            ->delete();

        $this->cycleRememberToken($owner);

        return $deleted;
    }

    private function cycleRememberToken(Authenticatable $owner): void
    {
        if ($owner instanceof Model && method_exists($owner, 'setRememberToken')) {
            $owner->setRememberToken(Str::random(60));
            $owner->saveQuietly();
        }
    }
}
