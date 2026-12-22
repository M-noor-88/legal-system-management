<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * FROZEN SNAPSHOT of the permission catalogue as of 2026-08-02.
 *
 * Why a literal list instead of `foreach (PermissionCatalog::all() …)`:
 * a migration is a historical FACT, the catalogue is TODAY's truth. A migration
 * that reads the catalogue installs whatever the catalogue happens to say when
 * it runs — which means (a) it can never install a key on a database that has
 * already migrated past it, and (b) the guard test in
 * tests/Feature/Rbac/PermissionInstallCoverageTest.php becomes a tautology,
 * because the baseline install would re-read the catalogue during the test's own
 * migration run and every key would trivially be present.
 *
 * So: every future permission key ships with its own install migration carrying
 * its own literal rows. PermissionCatalog and the migration are edited in the
 * same commit, and the guard tests prove the two never drift.
 *
 * This first one is the backfill. It is a complete no-op on a fresh database
 * (the baseline migration already installed 51 of these from the catalogue), and
 * on an already-migrated database it inserts the keys that were added to the
 * catalogue AFTER the baseline shipped — today that is `lookups.manage`, which
 * has been rendering as an un-savable checkbox on /roles ever since.
 */
return new class extends Migration
{
    /** @var list<array{key:string, group:string, label:string, scoped:bool}> */
    private const PERMISSIONS = [
        ['key' => 'clients.viewAny', 'group' => 'clients', 'label' => 'عرض قائمة العملاء', 'scoped' => false],
        ['key' => 'clients.view', 'group' => 'clients', 'label' => 'عرض عميل', 'scoped' => false],
        ['key' => 'clients.create', 'group' => 'clients', 'label' => 'إضافة عميل', 'scoped' => false],
        ['key' => 'clients.update', 'group' => 'clients', 'label' => 'تعديل عميل', 'scoped' => false],
        ['key' => 'clients.manageSessions', 'group' => 'clients', 'label' => 'إدارة جلسات بوابة العميل', 'scoped' => false],
        ['key' => 'cases.viewAny', 'group' => 'cases', 'label' => 'عرض قائمة القضايا', 'scoped' => false],
        ['key' => 'cases.view', 'group' => 'cases', 'label' => 'عرض قضية', 'scoped' => true],
        ['key' => 'cases.create', 'group' => 'cases', 'label' => 'فتح قضية', 'scoped' => false],
        ['key' => 'cases.update', 'group' => 'cases', 'label' => 'تعديل قضية', 'scoped' => true],
        ['key' => 'cases.close', 'group' => 'cases', 'label' => 'إغلاق قضية', 'scoped' => true],
        ['key' => 'cases.addParty', 'group' => 'cases', 'label' => 'إدارة أطراف القضية', 'scoped' => true],
        ['key' => 'cases.addNote', 'group' => 'cases', 'label' => 'إضافة ملاحظات', 'scoped' => true],
        ['key' => 'cases.manageTeam', 'group' => 'cases', 'label' => 'إدارة فريق القضية', 'scoped' => true],
        ['key' => 'hearings.viewAny', 'group' => 'hearings', 'label' => 'عرض الجلسات', 'scoped' => false],
        ['key' => 'hearings.view', 'group' => 'hearings', 'label' => 'عرض جلسة', 'scoped' => true],
        ['key' => 'hearings.create', 'group' => 'hearings', 'label' => 'جدولة جلسة', 'scoped' => false],
        ['key' => 'hearings.update', 'group' => 'hearings', 'label' => 'تعديل جلسة', 'scoped' => true],
        ['key' => 'hearings.cancel', 'group' => 'hearings', 'label' => 'إلغاء جلسة', 'scoped' => true],
        ['key' => 'hearings.addMinutes', 'group' => 'hearings', 'label' => 'تسجيل محضر', 'scoped' => true],
        ['key' => 'tasks.viewAny', 'group' => 'tasks', 'label' => 'عرض المهام', 'scoped' => false],
        ['key' => 'tasks.view', 'group' => 'tasks', 'label' => 'عرض مهمة', 'scoped' => true],
        ['key' => 'tasks.create', 'group' => 'tasks', 'label' => 'إنشاء مهمة', 'scoped' => false],
        ['key' => 'tasks.update', 'group' => 'tasks', 'label' => 'تعديل مهمة', 'scoped' => true],
        ['key' => 'tasks.complete', 'group' => 'tasks', 'label' => 'إنجاز مهمة', 'scoped' => true],
        ['key' => 'tasks.delete', 'group' => 'tasks', 'label' => 'حذف مهمة', 'scoped' => false],
        ['key' => 'documents.view', 'group' => 'documents', 'label' => 'عرض/تنزيل المستندات', 'scoped' => true],
        ['key' => 'documents.create', 'group' => 'documents', 'label' => 'رفع مستند', 'scoped' => false],
        ['key' => 'documents.deleteAny', 'group' => 'documents', 'label' => 'حذف أي مستند', 'scoped' => false],
        ['key' => 'documents.toggleShare', 'group' => 'documents', 'label' => 'مشاركة المستند مع العميل', 'scoped' => false],
        ['key' => 'finance.contracts.viewAny', 'group' => 'finance', 'label' => 'عرض العقود', 'scoped' => false],
        ['key' => 'finance.contracts.view', 'group' => 'finance', 'label' => 'عرض عقد', 'scoped' => true],
        ['key' => 'finance.contracts.create', 'group' => 'finance', 'label' => 'إنشاء عقد', 'scoped' => false],
        ['key' => 'finance.contracts.update', 'group' => 'finance', 'label' => 'تعديل عقد', 'scoped' => false],
        ['key' => 'finance.contracts.approve', 'group' => 'finance', 'label' => 'اعتماد/رفض عقد', 'scoped' => false],
        ['key' => 'finance.contracts.cancel', 'group' => 'finance', 'label' => 'إلغاء عقد', 'scoped' => false],
        ['key' => 'finance.invoices.viewAny', 'group' => 'finance', 'label' => 'عرض الفواتير', 'scoped' => false],
        ['key' => 'finance.invoices.view', 'group' => 'finance', 'label' => 'عرض فاتورة', 'scoped' => true],
        ['key' => 'finance.invoices.create', 'group' => 'finance', 'label' => 'إصدار فاتورة', 'scoped' => false],
        ['key' => 'finance.invoices.registerReceipt', 'group' => 'finance', 'label' => 'تسجيل سند قبض', 'scoped' => false],
        ['key' => 'finance.invoices.cancel', 'group' => 'finance', 'label' => 'إلغاء فاتورة', 'scoped' => false],
        ['key' => 'reports.financial', 'group' => 'reports', 'label' => 'التقرير المالي', 'scoped' => false],
        ['key' => 'reports.management', 'group' => 'reports', 'label' => 'تقارير الإدارة', 'scoped' => false],
        ['key' => 'users.viewAny', 'group' => 'users', 'label' => 'عرض المستخدمين', 'scoped' => false],
        ['key' => 'users.view', 'group' => 'users', 'label' => 'عرض مستخدم', 'scoped' => false],
        ['key' => 'users.create', 'group' => 'users', 'label' => 'إضافة مستخدم', 'scoped' => false],
        ['key' => 'users.update', 'group' => 'users', 'label' => 'تعديل مستخدم', 'scoped' => false],
        ['key' => 'users.toggleActive', 'group' => 'users', 'label' => 'تفعيل/تعطيل مستخدم', 'scoped' => false],
        ['key' => 'users.manageSessions', 'group' => 'users', 'label' => 'إدارة أجهزة المستخدم', 'scoped' => false],
        ['key' => 'settings.office', 'group' => 'settings', 'label' => 'إعدادات المكتب', 'scoped' => false],
        ['key' => 'settings.audit', 'group' => 'settings', 'label' => 'سجل التدقيق', 'scoped' => false],
        ['key' => 'roles.manage', 'group' => 'settings', 'label' => 'إدارة الأدوار والصلاحيات', 'scoped' => false],
        ['key' => 'lookups.manage', 'group' => 'settings', 'label' => 'إدارة البيانات الرئيسية', 'scoped' => false],
    ];

    public function up(): void
    {
        $now = now();

        DB::table('permissions')->upsert(
            array_map(fn (array $p) => [
                'key'        => $p['key'],
                'group'      => $p['group'],
                'label'      => $p['label'],
                'is_scoped'  => $p['scoped'],
                'created_at' => $now,
                'updated_at' => $now,
            ], self::PERMISSIONS),
            ['key'],
            ['group', 'label', 'is_scoped', 'updated_at'],
        );

        // No grants: which ROLE holds a key is a separate decision, and the five
        // system roles were already granted from RoleBlueprint by the baseline.
        // `lookups.manage` stays super-only until an admin grants it on /roles —
        // which now actually persists.
    }

    public function down(): void
    {
        // Deliberately empty. This migration does not OWN these rows, it only
        // guarantees they exist; 2026_07_26_000001_create_rbac_tables drops the
        // table on rollback. Deleting here would destroy rows installed by the
        // baseline migration — exactly the bug being fixed in
        // 2026_07_27_000008_install_group_a_lookups::down().
    }
};