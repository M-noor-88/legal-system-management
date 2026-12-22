<?php

namespace App\Support\Rbac;

/**
 * The code-owned catalogue of every permission the system protects.
 *
 * This is a CLOSED set — permissions map 1:1 to real features, so only
 * developers add keys here. Admins compose roles from these keys (see the
 * role-management UI); they never invent permissions.
 *
 * `scoped = true` marks permissions where the "own" data-scope is meaningful
 * (row-level ABAC). Consumed by RbacInstaller, the seeder, policies, and tests.
 */
final class PermissionCatalog
{
    /**
     * @return array<int, array{key:string, group:string, label:string, scoped:bool}>
     */
    public static function all(): array
    {
        return [
            // ── Clients ───────────────────────────────────────────────
            ['key' => 'clients.viewAny',        'group' => 'clients',   'label' => 'عرض قائمة العملاء',        'scoped' => false],
            ['key' => 'clients.view',           'group' => 'clients',   'label' => 'عرض عميل',                 'scoped' => false],
            ['key' => 'clients.create',         'group' => 'clients',   'label' => 'إضافة عميل',               'scoped' => false],
            ['key' => 'clients.update',         'group' => 'clients',   'label' => 'تعديل عميل',               'scoped' => false],
            ['key' => 'clients.manageSessions', 'group' => 'clients',   'label' => 'إدارة جلسات بوابة العميل', 'scoped' => false],

            // ── Cases ─────────────────────────────────────────────────
            ['key' => 'cases.viewAny',          'group' => 'cases',     'label' => 'عرض قائمة القضايا',        'scoped' => false],
            ['key' => 'cases.view',             'group' => 'cases',     'label' => 'عرض قضية',                 'scoped' => true],
            ['key' => 'cases.create',           'group' => 'cases',     'label' => 'فتح قضية',                 'scoped' => false],
            ['key' => 'cases.update',           'group' => 'cases',     'label' => 'تعديل قضية',               'scoped' => true],
            ['key' => 'cases.close',            'group' => 'cases',     'label' => 'إغلاق قضية',               'scoped' => true],
            ['key' => 'cases.addParty',         'group' => 'cases',     'label' => 'إدارة أطراف القضية',       'scoped' => true],
            ['key' => 'cases.addNote',          'group' => 'cases',     'label' => 'إضافة ملاحظات',            'scoped' => true],
            ['key' => 'cases.manageTeam',       'group' => 'cases',     'label' => 'إدارة فريق القضية',        'scoped' => true],

            // ── Hearings ──────────────────────────────────────────────
            ['key' => 'hearings.viewAny',       'group' => 'hearings',  'label' => 'عرض الجلسات',              'scoped' => false],
            ['key' => 'hearings.view',          'group' => 'hearings',  'label' => 'عرض جلسة',                 'scoped' => true],
            ['key' => 'hearings.create',        'group' => 'hearings',  'label' => 'جدولة جلسة',               'scoped' => false],
            ['key' => 'hearings.update',        'group' => 'hearings',  'label' => 'تعديل جلسة',               'scoped' => true],
            ['key' => 'hearings.cancel',        'group' => 'hearings',  'label' => 'إلغاء جلسة',               'scoped' => true],
            ['key' => 'hearings.addMinutes',    'group' => 'hearings',  'label' => 'تسجيل محضر',               'scoped' => true],

            // ── Tasks ─────────────────────────────────────────────────
            ['key' => 'tasks.viewAny',          'group' => 'tasks',     'label' => 'عرض المهام',               'scoped' => false],
            ['key' => 'tasks.view',             'group' => 'tasks',     'label' => 'عرض مهمة',                 'scoped' => true],
            ['key' => 'tasks.create',           'group' => 'tasks',     'label' => 'إنشاء مهمة',               'scoped' => false],
            ['key' => 'tasks.update',           'group' => 'tasks',     'label' => 'تعديل مهمة',               'scoped' => true],
            ['key' => 'tasks.complete',         'group' => 'tasks',     'label' => 'إنجاز مهمة',               'scoped' => true],
            ['key' => 'tasks.delete',           'group' => 'tasks',     'label' => 'حذف مهمة',                 'scoped' => false],

            // ── Documents ─────────────────────────────────────────────
            ['key' => 'documents.view',         'group' => 'documents', 'label' => 'عرض/تنزيل المستندات',      'scoped' => true],
            ['key' => 'documents.create',       'group' => 'documents', 'label' => 'رفع مستند',                'scoped' => false],
            ['key' => 'documents.deleteAny',    'group' => 'documents', 'label' => 'حذف أي مستند',             'scoped' => false],
            ['key' => 'documents.toggleShare',  'group' => 'documents', 'label' => 'مشاركة المستند مع العميل', 'scoped' => false],

            // ── Finance: Contracts ────────────────────────────────────
            ['key' => 'finance.contracts.viewAny', 'group' => 'finance', 'label' => 'عرض العقود',             'scoped' => false],
            ['key' => 'finance.contracts.view',    'group' => 'finance', 'label' => 'عرض عقد',                'scoped' => true],
            ['key' => 'finance.contracts.create',  'group' => 'finance', 'label' => 'إنشاء عقد',              'scoped' => false],
            ['key' => 'finance.contracts.update',  'group' => 'finance', 'label' => 'تعديل عقد',              'scoped' => false],
            ['key' => 'finance.contracts.approve', 'group' => 'finance', 'label' => 'اعتماد/رفض عقد',         'scoped' => false],
            ['key' => 'finance.contracts.cancel',  'group' => 'finance', 'label' => 'إلغاء عقد',              'scoped' => false],

            // ── Finance: Invoices & Receipts ──────────────────────────
            ['key' => 'finance.invoices.viewAny',         'group' => 'finance', 'label' => 'عرض الفواتير',    'scoped' => false],
            ['key' => 'finance.invoices.view',            'group' => 'finance', 'label' => 'عرض فاتورة',      'scoped' => true],
            ['key' => 'finance.invoices.create',          'group' => 'finance', 'label' => 'إصدار فاتورة',    'scoped' => false],
            ['key' => 'finance.invoices.registerReceipt', 'group' => 'finance', 'label' => 'تسجيل سند قبض',   'scoped' => false],
            ['key' => 'finance.invoices.cancel',          'group' => 'finance', 'label' => 'إلغاء فاتورة',    'scoped' => false],

            // ── Advisory (corporate legal management) ─────────────────
            // Scope 'own' is defined per entity, as everywhere else: a company
            // means "I am on its legal team" (client_legal_team), a request
            // means "assigned to me", an obligation means "I am responsible".
            ['key' => 'advisory.companies.viewAny',   'group' => 'advisory', 'label' => 'عرض ملفات الشركات',       'scoped' => false],
            ['key' => 'advisory.companies.view',      'group' => 'advisory', 'label' => 'فتح ملف شركة',            'scoped' => true],
            ['key' => 'advisory.companies.manage',    'group' => 'advisory', 'label' => 'إدارة الممثلين والفريق',   'scoped' => false],
            ['key' => 'advisory.requests.viewAny',    'group' => 'advisory', 'label' => 'عرض الطلبات القانونية',    'scoped' => false],
            ['key' => 'advisory.requests.view',       'group' => 'advisory', 'label' => 'فتح طلب قانوني',          'scoped' => true],
            ['key' => 'advisory.requests.create',     'group' => 'advisory', 'label' => 'تسجيل طلب قانوني',        'scoped' => false],
            ['key' => 'advisory.requests.update',     'group' => 'advisory', 'label' => 'تعديل/تنفيذ الطلب',        'scoped' => true],
            ['key' => 'advisory.requests.assign',     'group' => 'advisory', 'label' => 'إسناد الطلبات',           'scoped' => false],
            ['key' => 'advisory.requests.approve',    'group' => 'advisory', 'label' => 'الاعتماد الداخلي للطلب',   'scoped' => false],
            ['key' => 'advisory.requests.convert',    'group' => 'advisory', 'label' => 'تحويل الطلب إلى قضية',     'scoped' => false],
            ['key' => 'advisory.contracts.viewAny',   'group' => 'advisory', 'label' => 'عرض عقود الشركات',        'scoped' => false],
            ['key' => 'advisory.contracts.view',      'group' => 'advisory', 'label' => 'فتح عقد شركة',            'scoped' => true],
            ['key' => 'advisory.contracts.manage',    'group' => 'advisory', 'label' => 'إدارة عقود الشركات',       'scoped' => false],
            ['key' => 'advisory.obligations.viewAny', 'group' => 'advisory', 'label' => 'عرض الالتزامات',          'scoped' => false],
            ['key' => 'advisory.obligations.view',    'group' => 'advisory', 'label' => 'فتح التزام',              'scoped' => true],
            ['key' => 'advisory.obligations.manage',  'group' => 'advisory', 'label' => 'إدارة الالتزامات',         'scoped' => false],
            ['key' => 'advisory.reports',             'group' => 'advisory', 'label' => 'تقارير الاستشارات',        'scoped' => false],

            // ── Reports ───────────────────────────────────────────────
            ['key' => 'reports.financial',      'group' => 'reports',   'label' => 'التقرير المالي',           'scoped' => false],
            ['key' => 'reports.management',      'group' => 'reports',   'label' => 'تقارير الإدارة',           'scoped' => false],

            // ── Users ─────────────────────────────────────────────────
            ['key' => 'users.viewAny',          'group' => 'users',     'label' => 'عرض المستخدمين',           'scoped' => false],
            ['key' => 'users.view',             'group' => 'users',     'label' => 'عرض مستخدم',               'scoped' => false],
            ['key' => 'users.create',           'group' => 'users',     'label' => 'إضافة مستخدم',             'scoped' => false],
            ['key' => 'users.update',           'group' => 'users',     'label' => 'تعديل مستخدم',             'scoped' => false],
            ['key' => 'users.toggleActive',     'group' => 'users',     'label' => 'تفعيل/تعطيل مستخدم',       'scoped' => false],
            ['key' => 'users.manageSessions',   'group' => 'users',     'label' => 'إدارة أجهزة المستخدم',     'scoped' => false],

            // ── Settings ──────────────────────────────────────────────
            ['key' => 'settings.office',        'group' => 'settings',  'label' => 'إعدادات المكتب',           'scoped' => false],
            ['key' => 'settings.audit',         'group' => 'settings',  'label' => 'سجل التدقيق',              'scoped' => false],
            ['key' => 'roles.manage',           'group' => 'settings',  'label' => 'إدارة الأدوار والصلاحيات', 'scoped' => false],
            ['key' => 'lookups.manage',         'group' => 'settings',  'label' => 'إدارة البيانات الرئيسية',  'scoped' => false],
        ];
    }

    /** Arabic labels for the permission groups (UI section headings). */
    public static function groupLabels(): array
    {
        return [
            'clients'   => 'العملاء',
            'cases'     => 'القضايا',
            'hearings'  => 'الجلسات',
            'tasks'     => 'المهام',
            'documents' => 'المستندات',
            'finance'   => 'المالية',
            'advisory'  => 'الاستشارات',
            'reports'   => 'التقارير',
            'users'     => 'المستخدمون',
            'settings'  => 'الإعدادات',
        ];
    }

    /** @return list<string> every permission key */
    public static function keys(): array
    {
        return array_column(self::all(), 'key');
    }
}
