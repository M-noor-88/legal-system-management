<?php

namespace App\Support\Integrity\Invariants\Platform;

use App\Support\Integrity\Invariant;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Somebody can always run the system (SEC-02): at least one ACTIVE account
 * holds a super role. UserAccountService refuses to switch off or demote the
 * last one; this catches whatever reached the table another way.
 */
final class AtLeastOneActiveSuperUser extends Invariant
{
    public function name(): string
    {
        return 'يوجد حساب نشط واحد على الأقل بصلاحيات كاملة';
    }

    public function module(): string
    {
        return 'platform';
    }

    public function violations(): Collection
    {
        $active = DB::table('users')
            ->join('roles', 'roles.key', '=', 'users.role')
            ->where('roles.is_super', true)
            ->where('users.is_active', true)
            ->count();

        return $active > 0
            ? collect()
            : collect([$this->violation('users', 'لا يوجد أي حساب نشط بصلاحيات كاملة')]);
    }
}
