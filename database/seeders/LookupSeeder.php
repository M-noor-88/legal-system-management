<?php

namespace Database\Seeders;

use App\Support\Lookups\LookupInstaller;
use Illuminate\Database\Seeder;

/**
 * Seeds the baseline master-data rows from the code enums declared in
 * LookupRegistry. The install logic lives in LookupInstaller so the seeder and
 * the feature migrations share one implementation — the seeder is simply the
 * caller allowed to read the registry.
 *
 * insertOrIgnore, so admin edits and additions survive a re-seed: it only
 * guarantees the system rows exist.
 */
class LookupSeeder extends Seeder
{
    public function run(): void
    {
        LookupInstaller::installFromRegistry();
    }
}
