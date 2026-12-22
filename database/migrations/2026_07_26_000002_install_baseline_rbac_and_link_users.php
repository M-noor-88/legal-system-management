<?php

use App\Support\Rbac\RbacInstaller;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Installs the baseline RBAC data (permissions + 5 system roles + grants) and
 * then FK-links users.role → roles.key.
 *
 * Order matters: the baseline is installed HERE (in a migration, not a seeder)
 * so that `php artisan migrate` on an existing DB — and RefreshDatabase in
 * tests — both have the five roles present before the FK is added and before
 * any user row references a role key. The existing users.role values
 * ('lawyer', 'secretary', …) become valid immediately.
 */
return new class extends Migration
{
    public function up(): void
    {
        // 1) Seed the catalogue + system roles (idempotent).
        RbacInstaller::installBaseline();

        // 2) Backstop: any user whose role key somehow isn't a known role gets
        //    parked on 'secretary' so the FK below can't fail on legacy data.
        $validKeys = DB::table('roles')->pluck('key')->all();
        if (! empty($validKeys)) {
            DB::table('users')->whereNotIn('role', $validKeys)->update(['role' => 'secretary']);
        }

        // 3) FK-link users.role → roles.key (roles.key is unique).
        Schema::table('users', function (Blueprint $table) {
            $table->foreign('role')->references('key')->on('roles')->cascadeOnUpdate();
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropForeign(['role']);
        });

        // Leave the RBAC rows for the create-tables migration's down() to drop.
    }
};
