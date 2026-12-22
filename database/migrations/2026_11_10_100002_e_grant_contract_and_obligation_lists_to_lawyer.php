<?php

use App\Enums\UserRole;
use App\Models\Role;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Brings the migrated system lawyer role level with RoleBlueprint.
 *
 * The role held `advisory.contracts.view` and `advisory.obligations.view` at
 * scope 'own' but not the matching `viewAny`, so the two list screens answered
 * 403 while a deep link into one of their own rows opened — a half-grant, the
 * same gap 2026_08_05_000002 closed for the companies list. Both lists are
 * row-scoped by `visibleTo()` (contracts: legal-team membership; obligations:
 * the responsible user), so `viewAny` opens the screen without widening reach.
 *
 * Touches the row ONLY when it exists and is still a system role: an office
 * that deleted it, or replaced it with a role of its own under that key, keeps
 * what it chose. insertOrIgnore against the (role_id, permission_id) key makes
 * re-running safe and never overwrites a grant an admin already edited.
 */
return new class extends Migration
{
    private const PERMISSIONS = ['advisory.contracts.viewAny', 'advisory.obligations.viewAny'];

    public function up(): void
    {
        $roleKey = UserRole::Lawyer->value;

        $roleId = DB::table('roles')
            ->where('key', $roleKey)
            ->where('is_system', true)
            ->where('is_super', false)
            ->value('id');

        if ($roleId === null) {
            return;
        }

        $permIds = DB::table('permissions')->whereIn('key', self::PERMISSIONS)->pluck('id');

        if ($permIds->isEmpty()) {
            return;
        }

        DB::table('role_permission')->insertOrIgnore(
            $permIds->map(fn ($permId) => [
                'role_id'       => $roleId,
                'permission_id' => $permId,
                'scope'         => 'all',
            ])->all(),
        );

        DB::afterCommit(fn () => Role::flushPermissionCache($roleKey));
        Role::flushPermissionCache($roleKey);
    }

    /** Deletes the two pivot rows only — the keys belong to the advisory install. */
    public function down(): void
    {
        $roleKey = UserRole::Lawyer->value;
        $roleId  = DB::table('roles')->where('key', $roleKey)->where('is_system', true)->value('id');

        if ($roleId === null) {
            return;
        }

        DB::table('role_permission')
            ->where('role_id', $roleId)
            ->whereIn('permission_id', DB::table('permissions')->whereIn('key', self::PERMISSIONS)->select('id'))
            ->delete();

        Role::flushPermissionCache($roleKey);
    }
};
