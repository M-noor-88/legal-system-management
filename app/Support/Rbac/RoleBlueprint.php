<?php

namespace App\Support\Rbac;

/**
 * The five built-in ("system") roles and their EXACT permission grants,
 * derived 1:1 from the pre-refactor policies so day-one behavior is identical
 * (parity). Each grant is `permissionKey => scope` where scope is 'all' | 'own'
 * (scope only matters for permissions flagged `scoped` in PermissionCatalog).
 *
 * `system_admin` is a super role: it holds everything implicitly through the
 * permission map (HasPermissions::permissionsMap() reports super), so it carries
 * no explicit grants here. NOT via Gate::before — see the comment in
 * AppServiceProvider: a blanket Gate::before would also bypass business guards
 * like "an admin cannot deactivate themselves".
 *
 * These roles are seeded as `is_system` (key immutable, cannot be deleted).
 */
final class RoleBlueprint
{
    /**
     * @return array<string, array{label:string, description:string, is_super:bool, is_system:bool, sort_order:int, permissions:array<string,string>}>
     */
    public static function all(): array
    {
        return [
            'system_admin' => [
                'label'       => 'مدير النظام',
                'description' => 'صلاحية كاملة على النظام وإدارة المستخدمين والأدوار وسجل التدقيق.',
                'is_super'    => true,
                'is_system'   => true,
                'sort_order'  => 1,
                'permissions' => [], // implicit ALL via the super flag — see the class docblock
            ],

            'office_manager' => [
                'label'       => 'مدير المكتب',
                'description' => 'إدارة كل العمليات التشغيلية والمالية والتقارير.',
                'is_super'    => false,
                'is_system'   => true,
                'sort_order'  => 2,
                'permissions' => self::allScope([
                    'clients.viewAny', 'clients.view', 'clients.create', 'clients.update', 'clients.manageSessions',
                    'cases.viewAny', 'cases.view', 'cases.create', 'cases.update', 'cases.close',
                    'cases.addParty', 'cases.addNote', 'cases.manageTeam',
                    'hearings.viewAny', 'hearings.view', 'hearings.create', 'hearings.update', 'hearings.cancel', 'hearings.addMinutes',
                    'tasks.viewAny', 'tasks.view', 'tasks.create', 'tasks.update', 'tasks.complete', 'tasks.delete',
                    'documents.view', 'documents.create', 'documents.deleteAny', 'documents.toggleShare',
                    'finance.contracts.viewAny', 'finance.contracts.view', 'finance.contracts.create',
                    'finance.contracts.update', 'finance.contracts.approve', 'finance.contracts.cancel',
                    'finance.invoices.viewAny', 'finance.invoices.view', 'finance.invoices.create',
                    'finance.invoices.registerReceipt', 'finance.invoices.cancel',
                    'advisory.companies.viewAny', 'advisory.companies.view', 'advisory.companies.manage',
                    'advisory.requests.viewAny', 'advisory.requests.view', 'advisory.requests.create',
                    'advisory.requests.update', 'advisory.requests.assign', 'advisory.requests.approve',
                    'advisory.requests.convert',
                    'advisory.contracts.viewAny', 'advisory.contracts.view', 'advisory.contracts.manage',
                    'advisory.obligations.viewAny', 'advisory.obligations.view', 'advisory.obligations.manage',
                    'advisory.reports',
                    'reports.financial', 'reports.management',
                    'users.viewAny', 'users.view',
                    'settings.office',
                ]),
            ],

            'secretary' => [
                'label'       => 'سكرتير',
                'description' => 'تسجيل العملاء وجدولة الجلسات والمهام ورفع المستندات.',
                'is_super'    => false,
                'is_system'   => true,
                'sort_order'  => 3,
                'permissions' => self::merge(
                    self::allScope([
                        'clients.viewAny', 'clients.view', 'clients.create', 'clients.update',
                        'cases.viewAny', 'cases.view', 'cases.create', 'cases.addNote',
                        'hearings.viewAny', 'hearings.view', 'hearings.create', 'hearings.update',
                        'tasks.viewAny', 'tasks.create',
                        'documents.view', 'documents.create',
                        // Advisory: intake and follow-up, no editing/assigning/
                        // approving/converting (D-04).
                        'advisory.companies.viewAny', 'advisory.companies.view',
                        'advisory.requests.viewAny', 'advisory.requests.view', 'advisory.requests.create',
                        'advisory.obligations.viewAny', 'advisory.obligations.view',
                        'users.viewAny', 'users.view',
                    ]),
                    self::ownScope(['tasks.view', 'tasks.update', 'tasks.complete']),
                ),
            ],

            'lawyer' => [
                'label'       => 'محامٍ',
                'description' => 'العمل على القضايا المُسندة إليه فقط.',
                'is_super'    => false,
                'is_system'   => true,
                'sort_order'  => 4,
                'permissions' => self::merge(
                    self::allScope([
                        'cases.viewAny', 'cases.create',
                        'hearings.viewAny', 'hearings.create',
                        'tasks.viewAny', 'tasks.create',
                        'documents.create',
                        'advisory.requests.viewAny', 'advisory.requests.create',
                        // Opens the companies LIST; which rows it contains is
                        // decided by the 'own' scope on advisory.companies.view
                        // below, so this grants reach to the screen, not to data.
                        'advisory.companies.viewAny',
                        // Same reasoning for the contracts and obligations
                        // lists: both are visibleTo-scoped by the 'own' grants
                        // below (legal team / responsible), so these open the
                        // screens without widening which rows they hold.
                        'advisory.contracts.viewAny', 'advisory.obligations.viewAny',
                        'users.viewAny', 'users.view',
                    ]),
                    self::ownScope([
                        'cases.view', 'cases.update', 'cases.addParty', 'cases.addNote',
                        'hearings.view', 'hearings.update', 'hearings.cancel', 'hearings.addMinutes',
                        'tasks.view', 'tasks.update', 'tasks.complete',
                        'documents.view',
                        'finance.contracts.view', 'finance.invoices.view',
                        // Advisory: works on what is assigned to them, and sees
                        // the companies whose legal team they belong to.
                        // Deliberately WITHOUT assign/approve/convert — that is
                        // the separation of duties in D-04: the adviser who does
                        // the work does not sign it off.
                        'advisory.requests.view', 'advisory.requests.update',
                        'advisory.companies.view', 'advisory.contracts.view', 'advisory.obligations.view',
                    ]),
                ),
            ],

            'accountant' => [
                'label'       => 'محاسب',
                'description' => 'الوحدة المالية بالكامل مع عرض القضايا والعملاء.',
                'is_super'    => false,
                'is_system'   => true,
                'sort_order'  => 5,
                'permissions' => self::merge(
                    self::allScope([
                        'clients.viewAny', 'clients.view',
                        'cases.viewAny', 'cases.view',
                        'hearings.viewAny', 'hearings.view',
                        'tasks.viewAny', 'tasks.create',
                        'finance.contracts.viewAny', 'finance.contracts.view', 'finance.contracts.create',
                        'finance.contracts.update', 'finance.contracts.approve',
                        'finance.invoices.viewAny', 'finance.invoices.view', 'finance.invoices.create',
                        'finance.invoices.registerReceipt',
                        'reports.financial',
                        'users.viewAny', 'users.view',
                    ]),
                    self::ownScope(['tasks.view', 'tasks.update', 'tasks.complete']),
                ),
            ],
        ];
    }

    /** @param list<string> $keys @return array<string,string> */
    private static function allScope(array $keys): array
    {
        return array_fill_keys($keys, 'all');
    }

    /** @param list<string> $keys @return array<string,string> */
    private static function ownScope(array $keys): array
    {
        return array_fill_keys($keys, 'own');
    }

    private static function merge(array ...$maps): array
    {
        return array_merge(...$maps);
    }
}
