<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * SEC-29 — an e-mail address is one address however it is typed.
 *
 *  1. Refuse to run while two rows in one table are the same address in a
 *     different case. Merging them is a decision about two people's accounts
 *     (which one keeps the history? the password?) and a migration must not
 *     guess. Nothing is written before the check, so a refusal leaves the
 *     database exactly as it was.
 *  2. Store every address trimmed and in lower case — what the models'
 *     mutator writes from now on.
 *  3. A unique index on lower(email) so a capital written around the model
 *     still cannot make a second account.
 *
 * The original `*_email_unique` constraints are KEPT, deliberately: sign-in,
 * the reset broker and the `unique` validation rule all look an address up by
 * plain equality, and only a plain index serves that. With every value stored
 * lower-case the two indexes agree; the expression index is the guarantee, the
 * plain one the lookup path. Plain `CREATE UNIQUE INDEX` — valid on 15.
 */
return new class extends Migration
{
    private const TABLES = ['users', 'clients'];

    public function up(): void
    {
        $clashes = [];

        foreach (self::TABLES as $table) {
            $rows = DB::table($table)
                ->selectRaw('lower(btrim(email)) as address, count(*) as n')
                ->groupByRaw('lower(btrim(email))')
                ->havingRaw('count(*) > 1')
                ->orderBy('address')
                ->get();

            foreach ($rows as $row) {
                $clashes[] = "{$table}: {$row->address} ({$row->n})";
            }
        }

        if ($clashes !== []) {
            throw new RuntimeException(
                'توقّف الترحيل: بريد مكرر يختلف بحالة الأحرف فقط. وحّد الحسابات المكررة يدوياً ثم أعد التشغيل — '
                .implode('، ', $clashes)
            );
        }

        foreach (self::TABLES as $table) {
            DB::table($table)
                ->whereRaw('email <> lower(btrim(email))')
                ->update(['email' => DB::raw('lower(btrim(email))')]);

            DB::statement("CREATE UNIQUE INDEX IF NOT EXISTS {$table}_email_lower_unique ON {$table} (lower(email))");
        }
    }

    public function down(): void
    {
        foreach (self::TABLES as $table) {
            DB::statement("DROP INDEX IF EXISTS {$table}_email_lower_unique");
        }
    }
};
