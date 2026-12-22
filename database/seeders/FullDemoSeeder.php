<?php

namespace Database\Seeders;

use App\Models\Court;
use App\Models\Lookup;
use App\Models\OfficeSetting;
use App\Models\Role;
use App\Support\Demo\DemoAccounts;
use App\Support\Features;
use Database\Seeders\Demo\AdvisoryDemoSeeder;
use Database\Seeders\Demo\AuditTrailDemoSeeder;
use Database\Seeders\Demo\DemoDirectory;
use Database\Seeders\Demo\DemoSeederPart;
use Database\Seeders\Demo\DocumentsDemoSeeder;
use Database\Seeders\Demo\FinanceDemoSeeder;
use Database\Seeders\Demo\LitigationDemoSeeder;
use Database\Seeders\Demo\NotificationsDemoSeeder;
use Database\Seeders\Demo\OfficeDemoSeeder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

/**
 * The complete showcase — every section of the system populated, signing in
 * with exactly the accounts of CoreDemoSeeder (App\Support\Demo\DemoAccounts).
 *
 * It does not re-create the core dataset: it CALLS CoreDemoSeeder and builds on
 * it, so the five staff accounts, the two portal accounts and the core cases
 * are the same rows whichever seeder an office was shown first.
 *
 *   CoreDemoSeeder           5 staff · 4 clients · 2 cases · 6 hearings · 10 tasks
 *   Demo\OfficeDemoSeeder     letterhead, staff sign-ins, 6 more clients (no logins)
 *   Demo\LitigationDemoSeeder 9 more cases: parties, notes, teams, hearings + minutes, tasks
 *   Demo\DocumentsDemoSeeder  case documents with real files on the secure disk
 *   Demo\FinanceDemoSeeder    fee contracts → installments → invoices → proofs → receipts
 *   Demo\AdvisoryDemoSeeder   the legal-administration unit, end to end
 *   Demo\NotificationsDemoSeeder  what waits in each bell
 *   Demo\AuditTrailDemoSeeder     the activity log moved onto the calendar
 *
 * Every date is relative to the day it runs, so the demo always reads as a
 * firm in the middle of its year: hearings in the coming weeks, receipts this
 * month, a contract running out inside its reminder window.
 *
 * Run it on an EMPTY, migrated database:
 *
 *   php artisan migrate:fresh --seeder=FullDemoSeeder
 *
 * or, on a database that is migrated but empty:
 *
 *   php artisan db:seed --class=FullDemoSeeder
 *
 * The advisory part is seeded whatever FEATURE_ADVISORY says — the schema is
 * never conditional, and switching the module off hides data rather than
 * deleting it — so turning the flag on later shows a complete unit at once.
 *
 * Safe to run twice: it stops when its own clients already exist.
 */
class FullDemoSeeder extends Seeder
{
    public function run(): void
    {
        if (DB::table('clients')->where('email', DemoDirectory::clientEmail('rawasi'))->exists()) {
            $this->command?->warn('FullDemoSeeder: the full demo is already present — skipping.');

            return;
        }

        Model::unguarded(function () {
            $this->prerequisites();

            // Everything the audit trail records from here on is this run's.
            AuditTrailDemoSeeder::$watermark = (int) DB::table('activity_log')->max('id');
            DemoSeederPart::$activityMoments = [];

            $this->call(CoreDemoSeeder::class);

            // One transaction for the rest: a failure leaves the database as
            // CoreDemoSeeder left it, never half a demo.
            DB::transaction(fn () => $this->call([
                OfficeDemoSeeder::class,
                LitigationDemoSeeder::class,
                DocumentsDemoSeeder::class,
                FinanceDemoSeeder::class,
                AdvisoryDemoSeeder::class,
                NotificationsDemoSeeder::class,
                AuditTrailDemoSeeder::class,
            ]));
        });

        $this->summary();
    }

    /** Baseline rows the migrations normally install — restored if removed by hand. */
    private function prerequisites(): void
    {
        if (Role::count() === 0) {
            $this->call(RolesPermissionsSeeder::class);
        }
        if (Lookup::count() === 0) {
            $this->call(LookupSeeder::class);
        }
        if (Court::count() === 0) {
            $this->call(CourtsSeeder::class);
        }
        if (OfficeSetting::count() === 0) {
            $this->call(OfficeSettingsSeeder::class);
        }
    }

    private function summary(): void
    {
        $output = $this->command?->getOutput();

        if ($output === null) {
            return;
        }

        $output->newLine();
        $output->writeln('<info>Full demo ready.</info> Staff password: <comment>'.DemoAccounts::STAFF_PASSWORD
            .'</comment> · portal password: <comment>'.DemoAccounts::CLIENT_PASSWORD.'</comment>');

        foreach (DemoAccounts::staff() as $account) {
            $output->writeln("  staff   {$account['email']}");
        }
        foreach (DemoAccounts::portal() as $account) {
            $output->writeln("  portal  {$account['email']}");
        }

        $output->writeln('  guide   '.url('/guide'));

        if (! Features::enabled('advisory')) {
            $output->newLine();
            $this->command->warn(
                'The advisory module is OFF on this deployment (FEATURE_ADVISORY=false): its demo data is seeded '
                .'but hidden. Set FEATURE_ADVISORY=true in .env, then run `php artisan config:clear` to show it.'
            );
        }
    }
}
