<?php

namespace App\Support\Lookups;

use App\Models\Lookup;
use Illuminate\Support\Facades\DB;

/**
 * Installer for master-data rows. Two entry points, deliberately separated —
 * the same split as RbacInstaller, for the same reason:
 *
 *  - install()/remove() take EXPLICIT literal data. Migrations use these, so a
 *    migration never reads LookupRegistry: a migration is a historical fact, the
 *    registry is today's truth. A migration that reads the registry installs
 *    whatever it happens to say when it runs, can never reach an already-migrated
 *    database, and — worst — its down() deletes rows a different migration created.
 *  - installFromRegistry() is the one place allowed to read the registry, and it
 *    is for the SEEDER only.
 *
 * A single install(?array $groups) taking a group filter would not do: a filter
 * still means the migration reads the registry. The split makes that structurally
 * impossible.
 *
 * Everything here is insertOrIgnore: it guarantees a row EXISTS, and never
 * rewrites one, so admin relabelling / recolouring / reordering survives.
 */
final class LookupInstaller
{
    /**
     * @param  array<string, list<array{key:string, label:string, color?:?string}>>  $values
     */
    public static function install(array $values): void
    {
        $now  = now();
        $rows = [];

        foreach ($values as $group => $groupValues) {
            foreach ($groupValues as $i => $v) {
                $rows[] = [
                    'group'      => $group,
                    'key'        => $v['key'],
                    'label'      => $v['label'],
                    'color'      => $v['color'] ?? null,
                    'sort_order' => $i,
                    'is_active'  => true,
                    'is_system'  => true,
                    'created_at' => $now,
                    'updated_at' => $now,
                ];
            }
        }

        if ($rows === []) {
            return;
        }

        // insertOrIgnore bypasses Eloquent, so no model events fire: the
        // timestamps are set above and the cache is dropped by hand below.
        DB::table('lookups')->insertOrIgnore($rows);

        self::flushAfterCommit();
    }

    /**
     * Remove exactly the listed (group, key) pairs — for a feature migration's
     * down(). Only system rows, so an admin's own additions are never collateral.
     *
     * @param  array<string, list<array{key:string, label:string, color?:?string}>>  $values
     */
    public static function remove(array $values): void
    {
        foreach ($values as $group => $groupValues) {
            $keys = array_column($groupValues, 'key');

            if ($keys === []) {
                continue;
            }

            DB::table('lookups')
                ->where('group', $group)
                ->whereIn('key', $keys)
                ->where('is_system', true)
                ->delete();
        }

        self::flushAfterCommit();
    }

    /**
     * Seed from the code enums declared in LookupRegistry. SEEDER ONLY — never
     * call this from a migration.
     *
     * @param  list<string>|null  $groups  restrict to these groups (null = all)
     */
    public static function installFromRegistry(?array $groups = null): void
    {
        $values = [];

        foreach (LookupRegistry::all() as $group => $meta) {
            if ($groups !== null && ! in_array($group, $groups, true)) {
                continue;
            }

            $colors = $meta['colors'] ?? [];

            $values[$group] = array_map(fn ($case) => [
                'key'   => $case->value,
                'label' => $case->label(),
                'color' => $colors[$case->value] ?? null,
            ], $meta['enum']::cases());
        }

        self::install($values);
    }

    /** See RbacInstaller::flushAfterCommit() — same pre-commit race. */
    private static function flushAfterCommit(): void
    {
        DB::afterCommit(fn () => Lookup::flushCache());
    }
}
