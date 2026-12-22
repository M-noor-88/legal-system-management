<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * FROZEN SNAPSHOT of the master-data catalogue as of 2026-08-02.
 *
 * Same reasoning as 2026_08_02_000001_install_permission_catalog_coverage: a
 * migration must not read LookupRegistry. Doing so makes it install whatever the
 * registry says at run time, which (a) never reaches an already-migrated
 * database, (b) makes the guard test a tautology, and (c) makes down() delete
 * rows a different migration created — the live bug being fixed in
 * 2026_07_27_000008_install_group_a_lookups::down().
 *
 * Note the granularity: (group, key), not group. Adding a new case to an EXISTING
 * enum — say a sixth PartyRole — is the identical production failure to adding a
 * whole new group, so every VALUE needs migration coverage, not every group.
 *
 * insertOrIgnore, so admin relabelling/recolouring survives untouched: this only
 * guarantees the row exists, it never rewrites one.
 */
return new class extends Migration
{
    /** @var array<string, list<array{key:string, label:string, color:?string}>> */
    private const VALUES = [
        'case_type' => [
            ['key' => 'commercial', 'label' => 'تجارية', 'color' => 'blue'],
            ['key' => 'labor', 'label' => 'عمالية', 'color' => 'emerald'],
            ['key' => 'personal_status', 'label' => 'أحوال شخصية', 'color' => 'violet'],
            ['key' => 'criminal', 'label' => 'جزائية', 'color' => 'rose'],
            ['key' => 'administrative', 'label' => 'إدارية', 'color' => 'slate'],
            ['key' => 'real_estate', 'label' => 'عقارية', 'color' => 'amber'],
            ['key' => 'execution', 'label' => 'تنفيذ', 'color' => 'gold'],
        ],
        'client_role' => [
            ['key' => 'plaintiff', 'label' => 'مدّعٍ', 'color' => 'blue'],
            ['key' => 'defendant', 'label' => 'مدّعى عليه', 'color' => 'rose'],
            ['key' => 'third_party', 'label' => 'طرف ثالث', 'color' => 'slate'],
        ],
        'hearing_type' => [
            ['key' => 'preliminary', 'label' => 'تمهيدية', 'color' => 'blue'],
            ['key' => 'pleading', 'label' => 'مرافعة', 'color' => 'violet'],
            ['key' => 'judgment', 'label' => 'نطق بالحكم', 'color' => 'amber'],
            ['key' => 'appeal', 'label' => 'استئناف', 'color' => 'gold'],
            ['key' => 'execution', 'label' => 'تنفيذ', 'color' => 'rose'],
        ],
        'hearing_result' => [
            ['key' => 'heard', 'label' => 'تم سماع المرافعة', 'color' => 'blue'],
            ['key' => 'postponed', 'label' => 'تأجيل', 'color' => 'amber'],
            ['key' => 'reserved', 'label' => 'حجز للحكم', 'color' => 'gold'],
            ['key' => 'judgment_issued', 'label' => 'النطق بالحكم', 'color' => 'emerald'],
        ],
        'client_attendance' => [
            ['key' => 'present', 'label' => 'حاضر', 'color' => 'emerald'],
            ['key' => 'absent', 'label' => 'غائب', 'color' => 'rose'],
            ['key' => 'represented', 'label' => 'ممثَّل بوكيل', 'color' => 'amber'],
        ],
        'party_type' => [
            ['key' => 'individual', 'label' => 'فرد', 'color' => 'blue'],
            ['key' => 'company', 'label' => 'شركة', 'color' => 'violet'],
            ['key' => 'government', 'label' => 'حكومي', 'color' => 'slate'],
        ],
        'party_role' => [
            ['key' => 'plaintiff', 'label' => 'مدّعٍ', 'color' => 'blue'],
            ['key' => 'defendant', 'label' => 'مدّعى عليه', 'color' => 'rose'],
            ['key' => 'third_party', 'label' => 'طرف ثالث', 'color' => 'slate'],
            ['key' => 'witness', 'label' => 'شاهد', 'color' => 'amber'],
            ['key' => 'expert', 'label' => 'خبير', 'color' => 'emerald'],
        ],
        'client_type' => [
            ['key' => 'individual', 'label' => 'فرد', 'color' => 'blue'],
            ['key' => 'company', 'label' => 'شركة', 'color' => 'violet'],
        ],
        'contract_type' => [
            ['key' => 'fixed', 'label' => 'مبلغ مقطوع', 'color' => 'blue'],
            ['key' => 'percentage', 'label' => 'نسبة من المحكوم به', 'color' => 'emerald'],
            ['key' => 'hourly', 'label' => 'بالساعة', 'color' => 'amber'],
            ['key' => 'mixed', 'label' => 'مختلط', 'color' => 'violet'],
        ],
        'payment_method' => [
            ['key' => 'bank_transfer', 'label' => 'تحويل بنكي', 'color' => 'blue'],
            ['key' => 'mada', 'label' => 'شبكة مدى', 'color' => 'violet'],
            ['key' => 'cash', 'label' => 'نقداً', 'color' => 'emerald'],
            ['key' => 'check', 'label' => 'شيك بنكي', 'color' => 'slate'],
        ],
        'task_priority' => [
            ['key' => 'high', 'label' => 'عالية', 'color' => 'rose'],
            ['key' => 'medium', 'label' => 'متوسطة', 'color' => 'amber'],
            ['key' => 'low', 'label' => 'منخفضة', 'color' => 'slate'],
        ],
    ];

    public function up(): void
    {
        $now  = now();
        $rows = [];

        foreach (self::VALUES as $group => $values) {
            foreach ($values as $i => $v) {
                $rows[] = [
                    'group'      => $group,
                    'key'        => $v['key'],
                    'label'      => $v['label'],
                    'color'      => $v['color'],
                    'sort_order' => $i,
                    'is_active'  => true,
                    'is_system'  => true,
                    'created_at' => $now,
                    'updated_at' => $now,
                ];
            }
        }

        // insertOrIgnore bypasses Eloquent, so no model events fire and the
        // timestamps must be set explicitly (both done above).
        DB::table('lookups')->insertOrIgnore($rows);

        // …and the shared cache must be dropped by hand for the same reason.
        DB::afterCommit(fn () => \App\Models\Lookup::flushCache());
    }

    public function down(): void
    {
        // Deliberately empty — see the RBAC coverage migration. These rows are
        // owned by 2026_07_27_000007/000008; 2026_07_27_000006 drops the table.
    }
};