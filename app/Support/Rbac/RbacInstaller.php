<?php

namespace App\Support\Rbac;

use App\Models\Role;
use Illuminate\Support\Facades\DB;
use RuntimeException;

/**
 * Installer for RBAC data. Two audiences, deliberately separated:
 *
 *  - MIGRATIONS call installPermissions()/grantToRoles() with EXPLICIT literal
 *    data (see 2026_08_02_000001_install_permission_catalog_coverage). They must
 *    never read PermissionCatalog/RoleBlueprint — a migration is a historical
 *    fact, the catalogue is today's truth.
 *  - The FRESH-INSTALL path (the baseline migration + RolesPermissionsSeeder)
 *    calls installBaseline(), which is the one place allowed to read them.
 *
 * THE RULE: the installer ADDS, it never removes and never rewrites.
 *
 * That rules out both obvious primitives. `sync()` detaches every grant an admin
 * added on /roles. `syncWithoutDetaching()` looks safe but is `sync($ids, false)`,
 * whose attachNew() calls updateExistingPivot() for IDs already present — so it
 * REWRITES the pivot scope. An admin deliberately narrowing a system role's
 * cases.view to 'own' would have it silently widened back to 'all' by the next
 * feature migration that happens to mention that key. That is a privilege
 * escalation performed by a migration, with no audit trail.
 *
 * So grants go in via insertOrIgnore against the (role_id, permission_id)
 * composite primary key — one statement, race-safe, and an existing row keeps
 * whatever scope the admin chose.
 */
final class RbacInstaller
{
    /**
     * Upsert permission rows from an explicit list. Idempotent via the unique
     * index on permissions.key.
     *
     * @param  list<array{key:string, group:string, label:string, scoped:bool}>  $permissions
     */
    public static function installPermissions(array $permissions): void
    {
        if ($permissions === []) {
            return;
        }

        $now = now();

        DB::table('permissions')->upsert(
            array_map(fn (array $p) => [
                'key'        => $p['key'],
                'group'      => $p['group'],
                'label'      => $p['label'],
                'is_scoped'  => $p['scoped'],
                'created_at' => $now,
                'updated_at' => $now,
            ], $permissions),
            ['key'],
            ['group', 'label', 'is_scoped', 'updated_at'],
        );
    }

    /**
     * Add permission grants to roles. Never detaches, never rewrites an existing
     * row's scope.
     *
     * @param  array<string, array<string,string>>  $map  roleKey => [permKey => 'all'|'own']
     */
    public static function grantToRoles(array $map): void
    {
        $roles   = DB::table('roles')->get(['id', 'key', 'is_super']);
        $roleIds = $roles->where('is_super', false)->pluck('id', 'key');
        $permIds = DB::table('permissions')->pluck('id', 'key');

        $rows = [];

        foreach ($map as $roleKey => $grants) {
            // Unknown role, or a SUPER role. Super holds everything implicitly
            // through the permission map and RoleController refuses to edit its
            // grants, so explicit pivot rows would be permanently uneditable dead
            // weight that also skews withCount('permissions') on /roles.
            if (! isset($roleIds[$roleKey])) {
                continue;
            }

            foreach ($grants as $permKey => $scope) {
                if (! isset($permIds[$permKey])) {
                    // Loud, not silent. The previous `continue` here swallowed a
                    // typo in RoleBlueprint and produced a role quietly missing a
                    // permission — the exact failure mode this class exists to end.
                    throw new RuntimeException(
                        "RbacInstaller: role [{$roleKey}] was granted unknown permission [{$permKey}]. ".
                        'Install the permission before granting it.'
                    );
                }

                $rows[] = [
                    'role_id'       => $roleIds[$roleKey],
                    'permission_id' => $permIds[$permKey],
                    'scope'         => $scope,
                ];
            }
        }

        if ($rows === []) {
            return;
        }

        // PK (role_id, permission_id) ⇒ ON CONFLICT DO NOTHING on PostgreSQL.
        DB::table('role_permission')->insertOrIgnore($rows);

        self::flushAfterCommit();
    }

    /**
     * Remove permissions by key — for a feature migration's down(). The pivot
     * rows go with the FK cascade; roles are never touched.
     *
     * @param  list<string>  $keys
     */
    public static function removePermissions(array $keys): void
    {
        if ($keys === []) {
            return;
        }

        DB::table('permissions')->whereIn('key', $keys)->delete();

        self::flushAfterCommit();
    }

    /**
     * The fresh-install path: the full catalogue plus the five system roles and
     * their baseline grants. Called by the baseline migration and by
     * RolesPermissionsSeeder.
     *
     * Additive, like everything else here. On a genuinely fresh database
     * (migrate, migrate:fresh --seed, RefreshDatabase) there is nothing to
     * detach, so this is byte-identical to the sync() it replaces and day-one
     * parity is preserved. On a NON-fresh database — someone re-running the
     * seeder to "fix" something — it no longer silently revokes every
     * customization an admin made on /roles.
     */
    public static function installBaseline(): void
    {
        self::installPermissions(PermissionCatalog::all());

        $now = now();

        foreach (RoleBlueprint::all() as $key => $def) {
            DB::table('roles')->upsert([[
                'key'         => $key,
                'label'       => $def['label'],
                'description' => $def['description'],
                'is_super'    => $def['is_super'],
                'is_system'   => $def['is_system'],
                'sort_order'  => $def['sort_order'],
                'created_at'  => $now,
                'updated_at'  => $now,
            ]], ['key'], ['label', 'description', 'is_super', 'is_system', 'sort_order', 'updated_at']);
        }

        self::grantToRoles(array_map(
            fn (array $def) => $def['permissions'],
            RoleBlueprint::all(),
        ));

        self::flushAfterCommit();
    }

    /**
     * The Migrator wraps each migration in a transaction on PostgreSQL, so a
     * bare flush here would run BEFORE the commit — long enough for a concurrent
     * reader to repopulate the cache with pre-commit state. afterCommit is
     * RefreshDatabase-safe: the framework's transaction manager skips the
     * wrapping test transaction, so callbacks still fire immediately in tests.
     */
    private static function flushAfterCommit(): void
    {
        DB::afterCommit(fn () => Role::flushPermissionCache());
    }
}
