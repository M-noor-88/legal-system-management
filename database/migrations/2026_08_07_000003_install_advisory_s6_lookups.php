<?php

use App\Support\Lookups\LookupInstaller;
use Illuminate\Database\Migrations\Migration;

/**
 * Seeds the `advisory_contract_type` and `obligation_type` master-data groups
 * (D-02).
 *
 * Without this, both groups are EMPTY on any already-migrated database — the
 * type dropdowns render with no options and no contract or obligation can be
 * classified at all. LookupSeeder does not help: nobody runs db:seed against a
 * live database.
 *
 * The rows are frozen literals, deliberately not read from LookupRegistry: a
 * migration is a historical fact, and reading the registry is what turns
 * LookupInstallCoverageTest into a tautology. LookupInstaller is only the writer.
 *
 * `install()` uses insertOrIgnore, so re-running never overwrites a label,
 * colour or sort order the admin has since changed. `remove()` deletes only
 * these (group, key) pairs and only where is_system is true, so an admin-added
 * type survives a rollback.
 *
 * Seven and six values — both inside the ≤10 budget for a group that ships in
 * every Inertia response (§2.10).
 *
 * ⚠️ `obligation_type.contract_renewal` is load-bearing, not decorative: it is
 * the type AdvisoryContractService assigns to the obligation generated from a
 * contract's renewal_date (D-08 §5). Removing the row breaks that generation.
 */
return new class extends Migration
{
    /** @var array<string, list<array{key:string, label:string, color:?string}>> */
    private const VALUES = [
        'advisory_contract_type' => [
            ['key' => 'supply',         'label' => 'توريد',      'color' => 'blue'],
            ['key' => 'lease',          'label' => 'إيجار',      'color' => 'amber'],
            ['key' => 'employment',     'label' => 'عمل',        'color' => 'emerald'],
            ['key' => 'services',       'label' => 'خدمات',      'color' => 'violet'],
            ['key' => 'agency',         'label' => 'وكالة',      'color' => 'sky'],
            ['key' => 'partnership',    'label' => 'شراكة',      'color' => 'indigo'],
            ['key' => 'non_disclosure', 'label' => 'عدم إفشاء',  'color' => 'slate'],
        ],
        'obligation_type' => [
            ['key' => 'license_renewal',   'label' => 'تجديد رخصة',   'color' => 'amber'],
            ['key' => 'contract_renewal',  'label' => 'تجديد عقد',    'color' => 'violet'],
            ['key' => 'regulatory_reply',  'label' => 'رد نظامي',     'color' => 'rose'],
            ['key' => 'periodic_meeting',  'label' => 'اجتماع دوري',  'color' => 'blue'],
            ['key' => 'payment_due',       'label' => 'سداد مستحقات', 'color' => 'emerald'],
            ['key' => 'filing_submission', 'label' => 'تقديم إقرار',  'color' => 'slate'],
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
