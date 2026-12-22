<?php

use App\Support\Lookups\LookupRegistry;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Installs the remaining Group-A master-data rows (party/role/client/hearing/
 * finance/task classifications) from the registry. insertOrIgnore preserves any
 * existing rows and admin edits — it only adds the values that aren't there yet,
 * so existing databases pick up the new groups while fresh installs (already
 * seeded by the baseline migration) are a no-op.
 */
return new class extends Migration
{
    public function up(): void
    {
        $now = now();

        foreach (LookupRegistry::all() as $group => $meta) {
            $colors = $meta['colors'] ?? [];

            foreach ($meta['enum']::cases() as $i => $case) {
                DB::table('lookups')->insertOrIgnore([
                    'group'      => $group,
                    'key'        => $case->value,
                    'label'      => $case->label(),
                    'color'      => $colors[$case->value] ?? null,
                    'sort_order' => $i,
                    'is_active'  => true,
                    'is_system'  => true,
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);
            }
        }
    }

    /**
     * FROZEN SNAPSHOT of what up() installed — see below for why.
     *
     * @var array<string, list<string>>
     */
    private const INSTALLED = [
        'client_role' => ['plaintiff', 'defendant', 'third_party'],
        'hearing_type' => ['preliminary', 'pleading', 'judgment', 'appeal', 'execution'],
        'hearing_result' => ['heard', 'postponed', 'reserved', 'judgment_issued'],
        'client_attendance' => ['present', 'absent', 'represented'],
        'party_type' => ['individual', 'company', 'government'],
        'party_role' => ['plaintiff', 'defendant', 'third_party', 'witness', 'expert'],
        'client_type' => ['individual', 'company'],
        'contract_type' => ['fixed', 'percentage', 'hourly', 'mixed'],
        'payment_method' => ['bank_transfer', 'mada', 'cash', 'check'],
        'task_priority' => ['high', 'medium', 'low'],
    ];

    public function down(): void
    {
        // Frozen literals, NOT LookupRegistry::groups(). The registry is today's
        // truth; this migration is a historical fact. Reading the registry here
        // means a rollback deletes every is_system row of every group the
        // registry has grown SINCE — including rows a completely different
        // migration installed. A migration must only remove what it created.
        foreach (self::INSTALLED as $group => $keys) {
            DB::table('lookups')
                ->where('group', $group)
                ->whereIn('key', $keys)
                ->where('is_system', true)
                ->delete();
        }
    }
};
