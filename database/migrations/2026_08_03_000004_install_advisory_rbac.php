<?php

use App\Support\Rbac\RbacInstaller;
use Illuminate\Database\Migrations\Migration;

/**
 * Installs the 17 `advisory.*` permission keys (catalogue 52 → 69) and their
 * default grants on the built-in roles (D-04).
 *
 * Two things differ from the S0 coverage migrations, both on purpose:
 *
 *  1. Calling RbacInstaller here IS allowed. The doctrine is "a migration must
 *     never READ a live registry" — the rows below are frozen literals owned by
 *     this file, and the installer is only the writer. What is forbidden is
 *     `installPermissions(PermissionCatalog::all())`, which would make
 *     PermissionInstallCoverageTest a tautology and never reach a migrated DB.
 *
 *  2. down() genuinely deletes, because this migration OWNS these keys — unlike
 *     the coverage migrations, which only guarantee rows another migration
 *     created. role_permission.permission_id is ON DELETE CASCADE, so the pivot
 *     rows (including any an admin added from /roles) go with them.
 *
 * The `contracts.*` and `obligations.*` keys ship now even though their tables
 * arrive in S6: a permission with no feature yet is an inert row, whereas a
 * feature with no permission is exactly the production failure S0 fixed.
 */
return new class extends Migration
{
    /** @var list<array{key:string, group:string, label:string, scoped:bool}> */
    private const PERMISSIONS = [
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
    ];

    /**
     * Default distribution (D-04 §ب). `system_admin` is absent because it is a
     * super role — grantToRoles() skips super roles, and it already holds
     * everything through the permission map. `accountant` gets nothing.
     *
     * @var array<string, array<string,string>>
     */
    private const GRANTS = [
        'office_manager' => [
            'advisory.companies.viewAny'   => 'all',
            'advisory.companies.view'      => 'all',
            'advisory.companies.manage'    => 'all',
            'advisory.requests.viewAny'    => 'all',
            'advisory.requests.view'       => 'all',
            'advisory.requests.create'     => 'all',
            'advisory.requests.update'     => 'all',
            'advisory.requests.assign'     => 'all',
            'advisory.requests.approve'    => 'all',
            'advisory.requests.convert'    => 'all',
            'advisory.contracts.viewAny'   => 'all',
            'advisory.contracts.view'      => 'all',
            'advisory.contracts.manage'    => 'all',
            'advisory.obligations.viewAny' => 'all',
            'advisory.obligations.view'    => 'all',
            'advisory.obligations.manage'  => 'all',
            'advisory.reports'             => 'all',
        ],

        // Works on what is assigned to them; no assign/approve/convert.
        'lawyer' => [
            'advisory.requests.viewAny'  => 'all',
            'advisory.requests.create'   => 'all',
            'advisory.requests.view'     => 'own',
            'advisory.requests.update'   => 'own',
            'advisory.companies.view'    => 'own',
            'advisory.contracts.view'    => 'own',
            'advisory.obligations.view'  => 'own',
        ],

        // Intake and follow-up only.
        'secretary' => [
            'advisory.companies.viewAny'   => 'all',
            'advisory.companies.view'      => 'all',
            'advisory.requests.viewAny'    => 'all',
            'advisory.requests.view'       => 'all',
            'advisory.requests.create'     => 'all',
            'advisory.obligations.viewAny' => 'all',
            'advisory.obligations.view'    => 'all',
        ],
    ];

    public function up(): void
    {
        // Order is not interchangeable: grantToRoles() throws on a permission
        // key that is not installed yet.
        RbacInstaller::installPermissions(self::PERMISSIONS);
        RbacInstaller::grantToRoles(self::GRANTS);
    }

    public function down(): void
    {
        RbacInstaller::removePermissions(array_column(self::PERMISSIONS, 'key'));
    }
};
