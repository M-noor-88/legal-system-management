<?php

namespace App\Models;

use App\Support\Features;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\Cache;

class Role extends Model
{
    protected $fillable = ['key', 'label', 'description', 'is_super', 'is_system', 'sort_order'];

    protected function casts(): array
    {
        return [
            'is_super'  => 'boolean',
            'is_system' => 'boolean',
        ];
    }

    public function permissions(): BelongsToMany
    {
        return $this->belongsToMany(Permission::class, 'role_permission')
            ->withPivot('scope');
    }

    /** Staff users assigned to this role (users.role stores the role key). */
    public function users(): HasMany
    {
        return $this->hasMany(User::class, 'role', 'key');
    }

    /** Cache key for a role's resolved permission map. */
    public static function cacheKey(string $roleKey): string
    {
        return "rbac.role.{$roleKey}";
    }

    /**
     * A role's permissions as they stand for THIS deployment:
     * `{super, perms: key => scope, label}`. The one reader behind
     * `User::permissionsMap()` and `RoleGrants`, so a user's own power and
     * the power of a role they might hand out are measured the same way.
     *
     * @return array{super: bool, perms: array<string, string>, label: string|null}
     */
    public static function effectiveMap(string $roleKey): array
    {
        $map = Cache::rememberForever(self::cacheKey($roleKey), function () use ($roleKey): array {
            $role = self::where('key', $roleKey)->with('permissions')->first();

            if (! $role) {
                return ['super' => false, 'perms' => [], 'label' => null];
            }

            return [
                'super' => (bool) $role->is_super,
                'perms' => $role->permissions
                    ->mapWithKeys(fn ($p) => [$p->key => $p->pivot->scope])
                    ->all(),
                // The display label rides in the same per-role entry, so it is
                // flushed by the same Role::saved hook and costs no query.
                'label' => $role->label,
            ];
        });

        // Disabled modules are filtered here, OUTSIDE rememberForever, so the
        // cached map stays a faithful picture of the role row. Filtering inside
        // would bake the flag into a forever-cache: switching a module back on
        // would change nothing until someone ran `cache:clear`, and a role
        // warmed while it was off would keep an amputated map afterwards.
        $disabled = Features::disabledPermissionKeys();

        if ($disabled !== []) {
            $map['perms'] = array_diff_key($map['perms'], $disabled);
        }

        return $map;
    }

    /*
     * There is deliberately NO keysWithPermission() / "rbac.perm.{key}.roles"
     * cache here, and it should not be re-added as an "optimization".
     *
     * The inverse lookup ("which roles/users hold permission X?") is answered by
     * User::scopeWithPermission() in ONE live query. On the production cache
     * store (`database`) a cache hit is also one query, so caching buys nothing
     * — while a stale entry is a privilege bug, and per-permission keys cannot be
     * invalidated safely: the store has no tag support, so they cannot be
     * enumerated, and Cache::increment() returns false for a missing key, so a
     * generation counter silently stops bumping after any cache:clear.
     *
     * Note also that $role->permissions()->sync() fires NO model event, which is
     * why RoleController flushes by hand after every grant change — a per-role
     * cache is already the subtle part; a second, differently-keyed cache would
     * make it unmaintainable.
     */

    /**
     * Invalidate the cached permission map. Call after ANY write to a role or
     * its permission pivot — a stale permission is a security bug.
     */
    public static function flushPermissionCache(?string $roleKey = null): void
    {
        if ($roleKey !== null) {
            Cache::forget(self::cacheKey($roleKey));

            return;
        }

        foreach (self::query()->pluck('key') as $key) {
            Cache::forget(self::cacheKey($key));
        }
    }

    protected static function booted(): void
    {
        // Any change to a role row flushes its own cached map — and the old
        // key's too when the key itself changed. RoleController never renames a
        // key, but a stale map under the old key would be a privilege bug.
        static::saved(function (Role $role) {
            self::flushPermissionCache($role->key);

            if ($role->wasChanged('key') && is_string($old = $role->getOriginal('key'))) {
                self::flushPermissionCache($old);
            }
        });
        static::deleted(fn (Role $role) => self::flushPermissionCache($role->key));
    }
}
