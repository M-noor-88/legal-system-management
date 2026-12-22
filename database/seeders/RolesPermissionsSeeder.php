<?php

namespace Database\Seeders;

use App\Support\Rbac\RbacInstaller;
use Illuminate\Database\Seeder;

/**
 * Provisions the permission catalogue and the five system roles. Idempotent —
 * the same install runs in the baseline migration; this keeps
 * `migrate:fresh --seed` and manual re-seeds authoritative.
 */
class RolesPermissionsSeeder extends Seeder
{
    public function run(): void
    {
        RbacInstaller::installBaseline();
    }
}
