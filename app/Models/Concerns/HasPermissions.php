<?php

namespace App\Models\Concerns;

use App\Models\Role;
use App\Support\Features;

/**
 * Permission resolution for a staff User. The user's permission set is derived
 * from its single role and cached per-role — the cache key is the role string
 * already on the model, so an authorization check performs NO database query
 * once the cache is warm (and is memoized per request too).
 *
 * A super role (`roles.is_super`) holds everything through this map alone —
 * there is deliberately NO Gate::before, so policies still run for it and
 * business guards such as "nobody switches themselves off" hold for everyone.
 *
 * A permission belonging to a module this deployment did not buy is held by
 * NOBODY — see App\Support\Features. The check sits ahead of the super flag on
 * purpose: super grants every key it is asked about, including keys of a module
 * the office never bought, so filtering the map alone would hide the module
 * from every role except the one most likely to notice.
 */
trait HasPermissions
{
    /** @var array{super:bool, perms:array<string,string>}|null */
    protected ?array $permissionMapMemo = null;

    /**
     * @return array{super:bool, perms:array<string,string>, label?:string|null}
     */
    public function permissionsMap(): array
    {
        if ($this->permissionMapMemo !== null) {
            return $this->permissionMapMemo;
        }

        $roleKey = $this->roleKey();

        if ($roleKey === null || $roleKey === '') {
            return $this->permissionMapMemo = ['super' => false, 'perms' => [], 'label' => null];
        }

        return $this->permissionMapMemo = Role::effectiveMap($roleKey);
    }

    public function hasPermission(string $key): bool
    {
        if (Features::permissionDisabled($key)) {
            return false;
        }

        $map = $this->permissionsMap();

        return $map['super'] || array_key_exists($key, $map['perms']);
    }

    /** 'all' | 'own' | null (null = the user does not hold the permission). */
    public function permissionScope(string $key): ?string
    {
        if (Features::permissionDisabled($key)) {
            return null;
        }

        $map = $this->permissionsMap();

        if ($map['super']) {
            return 'all';
        }

        return $map['perms'][$key] ?? null;
    }

    public function isSuperAdmin(): bool
    {
        return $this->permissionsMap()['super'];
    }

    /**
     * The role's display label, read from the cached map (null for an entry
     * cached before labels were added — the frontend then falls back).
     */
    public function roleLabel(): ?string
    {
        return $this->permissionsMap()['label'] ?? null;
    }

    /** Forget the in-request memo (e.g. after the user's role changes). */
    public function forgetPermissionMemo(): void
    {
        $this->permissionMapMemo = null;
    }

    /**
     * The role as a plain string key, tolerant of the transitional `UserRole`
     * enum cast on `users.role` (removed in the final cleanup phase).
     */
    protected function roleKey(): ?string
    {
        $role = $this->role;

        if ($role instanceof \BackedEnum) {
            return (string) $role->value;
        }

        return $role === null ? null : (string) $role;
    }
}
