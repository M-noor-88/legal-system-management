<?php

use App\Support\Rbac\RbacInstaller;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Grants `advisory.companies.viewAny` to the adviser role (S4).
 *
 * The gap it closes: S2 gave the lawyer `advisory.companies.view` at scope
 * 'own' — "the companies whose legal team they belong to" — but never gave them
 * `viewAny`, which is what opens the LIST. The result was a role that could
 * follow a deep link into a company file but got a 403 on /advisory/companies,
 * with the sidebar item hidden. A permission to read the rows with no
 * permission to reach the screen is a half-grant, not a security boundary: the
 * list itself is row-scoped by the `view` scope, so `viewAny` adds no reach.
 *
 * No new permission KEY is installed here — the key has existed since
 * 2026_08_03_000004 — so the S0 coverage guards stay green untouched.
 *
 * grantToRoles() is insertOrIgnore against the (role_id, permission_id) primary
 * key, so re-running is safe and an admin who already narrowed this grant on
 * /roles keeps their scope.
 */
return new class extends Migration
{
    private const ROLE = 'lawyer';

    private const PERMISSION = 'advisory.companies.viewAny';

    public function up(): void
    {
        RbacInstaller::grantToRoles([self::ROLE => [self::PERMISSION => 'all']]);
    }

    /**
     * Deletes the pivot row only. removePermissions() would be wrong here: this
     * migration does not OWN the key, it only grants it — dropping the key would
     * take the office manager's grant with it.
     */
    public function down(): void
    {
        $roleId = DB::table('roles')->where('key', self::ROLE)->value('id');
        $permId = DB::table('permissions')->where('key', self::PERMISSION)->value('id');

        if ($roleId && $permId) {
            DB::table('role_permission')
                ->where('role_id', $roleId)
                ->where('permission_id', $permId)
                ->delete();

            DB::afterCommit(fn () => \App\Models\Role::flushPermissionCache(self::ROLE));
        }
    }
};
