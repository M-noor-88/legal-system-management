<?php

use App\Support\Lookups\LookupInstaller;
use Illuminate\Database\Migrations\Migration;

/**
 * Seeds the `legal_request_type` master-data group (D-02).
 *
 * Without this, the group is EMPTY on any already-migrated database — the
 * "request type" dropdown renders with no options and no advisory request can
 * be created at all. LookupSeeder does not help: nobody runs db:seed against a
 * live database.
 *
 * The rows are frozen literals, deliberately not read from LookupRegistry: a
 * migration is a historical fact, and reading the registry is what turns
 * LookupInstallCoverageTest into a tautology (same doctrine as the S0 install
 * migrations). LookupInstaller is only the writer here.
 *
 * `install()` uses insertOrIgnore, so re-running never overwrites a label,
 * colour or sort order the admin has since changed. `remove()` deletes only
 * these (group, key) pairs and only where is_system is true, so an admin-added
 * seventh type survives a rollback.
 *
 * Six values — inside the ≤10 budget for a shared-Inertia-payload group.
 */
return new class extends Migration
{
    /** @var array<string, list<array{key:string, label:string, color:?string}>> */
    private const VALUES = [
        'legal_request_type' => [
            ['key' => 'consultation',          'label' => 'استشارة',               'color' => 'blue'],
            ['key' => 'contract_review',       'label' => 'مراجعة عقد',            'color' => 'violet'],
            ['key' => 'letter_notice',         'label' => 'خطاب / إنذار',           'color' => 'amber'],
            ['key' => 'admin_decision_review', 'label' => 'مراجعة قرار إداري',      'color' => 'slate'],
            ['key' => 'violation_study',       'label' => 'دراسة مخالفة / مطالبة',  'color' => 'rose'],
            ['key' => 'legal_opinion',         'label' => 'رأي قانوني',             'color' => 'emerald'],
        ],
    ];

    public function up(): void
    {
        LookupInstaller::install(self::VALUES);
    }

    public function down(): void
    {
        LookupInstaller::remove(self::VALUES);
    }
};
