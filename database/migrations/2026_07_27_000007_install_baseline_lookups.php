<?php

use App\Support\Lookups\LookupRegistry;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Installs the baseline master-data rows from the code enums (LookupRegistry),
 * mirroring how baseline RBAC is installed via migration. Running at migrate
 * time means the rows exist everywhere — production, dev, and the test DB
 * (RefreshDatabase) — so validation that checks the `lookups` table always has
 * its seed values. LookupSeeder re-syncs the same rows for groups added later.
 */
return new class extends Migration
{
    public function up(): void
    {
        $now = now();

        foreach (LookupRegistry::all() as $group => $meta) {
            $enum   = $meta['enum'];
            $colors = $meta['colors'] ?? [];

            foreach ($enum::cases() as $i => $case) {
                DB::table('lookups')->updateOrInsert(
                    ['group' => $group, 'key' => $case->value],
                    [
                        'label'      => $case->label(),
                        'color'      => $colors[$case->value] ?? null,
                        'sort_order' => $i,
                        'is_active'  => true,
                        'is_system'  => true,
                        'updated_at' => $now,
                        'created_at' => $now,
                    ],
                );
            }
        }
    }

    public function down(): void
    {
        foreach (LookupRegistry::groups() as $group) {
            DB::table('lookups')->where('group', $group)->where('is_system', true)->delete();
        }
    }
};
