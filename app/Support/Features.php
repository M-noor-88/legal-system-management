<?php

namespace App\Support;

use App\Support\Rbac\PermissionCatalog;

/**
 * The sellable modules of the system, and what each one owns.
 *
 * The system ships to several law firms from one codebase, and not every firm
 * buys every module. A module is DECLARED here — code-owned, because what a
 * module contains is a fact about the code — and SWITCHED in `config/features.php`
 * — deployment-owned, because whether it was sold is a fact about the server.
 * Splitting the two is what keeps a customer's copy free of custom code.
 *
 * Turning a module off removes it from the deployment rather than hiding it:
 *
 *  - its permission keys are stripped from every user's map, which alone takes
 *    out the sidebar group, the report card, the record-page buttons and every
 *    policy that guards it (see HasPermissions);
 *  - its routes 404 (see EnsureFeature);
 *  - its master-data groups leave the shared Inertia payload;
 *  - its scheduled commands are never registered (see routes/console.php).
 *
 * 🔴 NOTHING HERE MAY TOUCH THE DATABASE. This class sits on the permission
 * path, and `RolePermissionTest::test_permission_check_hits_cache_after_warm`
 * asserts that a warm permission check costs ZERO queries. That is also why the
 * switch is a config value and not a row in a `modules` table.
 */
final class Features
{
    /**
     * feature key => the groups it owns. The ONE place this mapping lives.
     *
     *  -  permissionGroups:  values of PermissionCatalog's `group` field
     *  -  lookupGroups:      group keys declared in LookupRegistry
     */
    private const REGISTRY = [
        'advisory' => [
            'permissionGroups' => ['advisory'],
            'lookupGroups'     => ['legal_request_type', 'advisory_contract_type', 'obligation_type'],
        ],
    ];

    /** The shape of `disabled()` when every module is on — the common case. */
    private const NOTHING_DISABLED = ['permissions' => [], 'lookups' => []];

    /**
     * Resolved disabled sets, keyed by the signature of the disabled modules so
     * a test that flips a flag cannot poison the next test in the same process.
     *
     * @var array<string, array{permissions:array<string,true>, lookups:array<string,true>}>
     */
    private static array $disabledMemo = [];

    /** Is this module part of the deployment? Unknown keys default to enabled. */
    public static function enabled(string $feature): bool
    {
        return (bool) config("features.{$feature}", true);
    }

    /**
     * Every declared module and its state — shared with the frontend so the
     * portal (which has no permission system at all) can gate its navigation.
     *
     * @return array<string, bool>
     */
    public static function map(): array
    {
        $map = [];

        foreach (array_keys(self::REGISTRY) as $feature) {
            $map[$feature] = self::enabled($feature);
        }

        return $map;
    }

    /** Does this permission key belong to a module this deployment did not buy? */
    public static function permissionDisabled(string $key): bool
    {
        return isset(self::disabled()['permissions'][$key]);
    }

    /**
     * Every permission key owned by a disabled module, as a `key => true` set
     * ready for array_diff_key(). Empty — and free — when nothing is off.
     *
     * @return array<string, true>
     */
    public static function disabledPermissionKeys(): array
    {
        return self::disabled()['permissions'];
    }

    /** Does this master-data group belong to a disabled module? */
    public static function lookupGroupDisabled(string $group): bool
    {
        return isset(self::disabled()['lookups'][$group]);
    }

    /**
     * The permission catalogue minus the modules this deployment did not buy.
     *
     * 🔴 Used by BOTH RoleController::catalog() and ::syncPermissions(). They
     * must agree: the sync treats an un-rendered key as "carry the existing
     * grant across untouched", so a key hidden from the matrix keeps its grants
     * and the module comes back intact if the office buys it later. Filtering
     * only the matrix would make the sync delete every advisory grant the first
     * time an admin saved any unrelated role field.
     *
     * PermissionCatalog itself is deliberately NOT filtered — it describes what
     * the code protects, which is true regardless of what was sold, and
     * PermissionCatalogParityTest holds it equal to the `permissions` table.
     *
     * @return array<int, array{key:string, group:string, label:string, scoped:bool}>
     */
    public static function visiblePermissions(): array
    {
        $disabled = self::disabled()['permissions'];

        if ($disabled === []) {
            return PermissionCatalog::all();
        }

        return array_values(array_filter(
            PermissionCatalog::all(),
            fn (array $permission) => ! isset($disabled[$permission['key']]),
        ));
    }

    /**
     * Drop disabled modules' groups from a `group => options` master-data map.
     *
     * Called on the RESULT of Lookup::grouped(), never inside it: that cache is
     * `rememberForever`, and a filtered value baked into it would survive the
     * flag being switched back on until someone ran `cache:clear`.
     *
     * @param  array<string, mixed>  $grouped
     * @return array<string, mixed>
     */
    public static function filterLookups(array $grouped): array
    {
        $disabled = self::disabled()['lookups'];

        return $disabled === [] ? $grouped : array_diff_key($grouped, $disabled);
    }

    /** @return list<string> every declared module key */
    public static function keys(): array
    {
        return array_keys(self::REGISTRY);
    }

    /** @return list<string> the permission groups a module owns */
    public static function permissionGroups(string $feature): array
    {
        return self::REGISTRY[$feature]['permissionGroups'] ?? [];
    }

    /** @return list<string> the master-data groups a module owns */
    public static function lookupGroups(string $feature): array
    {
        return self::REGISTRY[$feature]['lookupGroups'] ?? [];
    }

    /**
     * The keys and groups owned by every disabled module.
     *
     * Returns immediately when nothing is off, which is the state of most
     * deployments and of the entire test suite — so the common path allocates
     * nothing and reads one config array.
     *
     * @return array{permissions:array<string,true>, lookups:array<string,true>}
     */
    private static function disabled(): array
    {
        $off = array_keys(array_filter(self::map(), fn (bool $on) => ! $on));

        if ($off === []) {
            return self::NOTHING_DISABLED;
        }

        return self::$disabledMemo[implode('|', $off)] ??= self::resolve($off);
    }

    /**
     * @param  list<string>  $off
     * @return array{permissions:array<string,true>, lookups:array<string,true>}
     */
    private static function resolve(array $off): array
    {
        $groups = [];
        $lookups = [];

        foreach ($off as $feature) {
            foreach (self::permissionGroups($feature) as $group) {
                $groups[$group] = true;
            }

            foreach (self::lookupGroups($feature) as $group) {
                $lookups[$group] = true;
            }
        }

        $permissions = [];

        foreach (PermissionCatalog::all() as $permission) {
            if (isset($groups[$permission['group']])) {
                $permissions[$permission['key']] = true;
            }
        }

        return ['permissions' => $permissions, 'lookups' => $lookups];
    }
}
