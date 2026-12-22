<?php

namespace App\Support\Integrity\Invariants\Platform;

use App\Support\Integrity\Invariant;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * A switched-off staff account keeps no session (SEC-03). Deactivation ends
 * every session in the same transaction, and EnsureUserIsActive puts out any
 * request that still arrives — a row here means something wrote around both.
 */
final class NoSessionForInactiveUser extends Invariant
{
    public function name(): string
    {
        return 'لا جلسة مفتوحة لحساب موظف معطَّل';
    }

    public function module(): string
    {
        return 'platform';
    }

    public function violations(): Collection
    {
        return DB::table('sessions')
            ->join('users', 'users.id', '=', 'sessions.user_id')
            ->where('users.is_active', false)
            ->select('users.email', DB::raw('count(*) as sessions'))
            ->groupBy('users.email')
            ->orderBy('users.email')
            ->get()
            ->map(fn ($row) => $this->violation($row->email, "جلسات مفتوحة: {$row->sessions}"));
    }
}
