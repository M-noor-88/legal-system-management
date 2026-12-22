<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $this->call([
            CourtsSeeder::class,
            OfficeSettingsSeeder::class,
            LookupSeeder::class,             // master data (case types, …) — admin-editable
            RolesPermissionsSeeder::class,   // permissions + system roles (before any users)
            UserSeeder::class,
           // DemoSeeder::class,   // realistic showcase data (5 users, 4 clients, 2 cases, 6 hearings, 10 tasks)
        ]);

        // Showcase datasets are run on their own, never from here:
        //   php artisan migrate:fresh --seeder=FullDemoSeeder   # every section, incl. finance + advisory
        //   php artisan db:seed --class=CoreDemoSeeder          # litigation only
        // Both sign in with App\Support\Demo\DemoAccounts; the public /guide lists them.
    }
}
