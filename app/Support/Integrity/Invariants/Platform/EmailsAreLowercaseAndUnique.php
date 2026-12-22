<?php

namespace App\Support\Integrity\Invariants\Platform;

use App\Support\Integrity\Invariant;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * SEC-29 — every address that signs in is stored trimmed and in lower case,
 * and no two accounts in one table are the same address.
 *
 * The models' mutator writes the first, the unique index on lower(email)
 * enforces the second. A row here means something wrote around the model —
 * and an address stored with a capital is one the sign-in form, which lowers
 * what it is given, can no longer find.
 */
final class EmailsAreLowercaseAndUnique extends Invariant
{
    private const TABLES = ['users' => 'موظف', 'clients' => 'عميل'];

    public function name(): string
    {
        return 'البريد بأحرف صغيرة وفريد في الموظفين والعملاء';
    }

    public function module(): string
    {
        return 'platform';
    }

    public function violations(): Collection
    {
        $found = collect();

        foreach (self::TABLES as $table => $kind) {
            DB::table($table)
                ->whereRaw('email <> lower(btrim(email))')
                ->orderBy('email')
                ->pluck('email')
                ->each(fn ($email) => $found->push($this->violation($email, "{$kind}: البريد ليس بأحرف صغيرة")));

            DB::table($table)
                ->selectRaw('lower(btrim(email)) as address, count(*) as n')
                ->groupByRaw('lower(btrim(email))')
                ->havingRaw('count(*) > 1')
                ->orderBy('address')
                ->get()
                ->each(fn ($row) => $found->push($this->violation($row->address, "{$kind}: البريد مكرر في {$row->n} حسابات")));
        }

        return $found;
    }
}
