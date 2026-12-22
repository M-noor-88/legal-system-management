<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Cache;

/**
 * A single master-data value (see the `lookups` table). Reads are cached per
 * group and shared to the frontend via HandleInertiaRequests; any write MUST
 * call Lookup::flushCache() so the cache and every Inertia payload stay fresh.
 */
class Lookup extends Model
{
    protected $fillable = [
        'group', 'key', 'label', 'color', 'sort_order', 'is_active', 'is_system',
    ];

    protected function casts(): array
    {
        return [
            'sort_order' => 'integer',
            'is_active'  => 'boolean',
            'is_system'  => 'boolean',
        ];
    }

    public function scopeGroup(Builder $query, string $group): Builder
    {
        return $query->where('group', $group);
    }

    public function scopeActive(Builder $query): Builder
    {
        return $query->where('is_active', true);
    }

    /**
     * Active options for one group as [{value, label, color}], ordered — the
     * shape both the <Select> inputs and the display label maps consume.
     *
     * @return array<int, array{value:string, label:string, color:?string}>
     */
    public static function optionsFor(string $group): array
    {
        return self::grouped()[$group] ?? [];
    }

    /**
     * Every active group as group => options[], cached. This is the single
     * payload shared to the frontend (auth-like) and read by useLookup().
     *
     * @return array<string, array<int, array{value:string, label:string, color:?string}>>
     */
    public static function grouped(): array
    {
        return Cache::rememberForever('lookups.grouped', fn () => self::query()
            ->active()
            ->orderBy('group')
            ->orderBy('sort_order')
            ->orderBy('label')
            ->get(['group', 'key', 'label', 'color'])
            ->groupBy('group')
            ->map(fn ($rows) => $rows->map(fn ($r) => [
                'value' => $r->key,
                'label' => $r->label,
                'color' => $r->color,
            ])->values()->all())
            ->all());
    }

    public static function flushCache(): void
    {
        Cache::forget('lookups.grouped');
    }

    /**
     * key => label for a whole group (active AND inactive) — for resolving the
     * display label of a stored value in reports/exports, where a since-disabled
     * value must still render its Arabic label.
     *
     * @return array<string, string>
     */
    public static function labels(string $group): array
    {
        return self::group($group)->pluck('label', 'key')->all();
    }

    protected static function booted(): void
    {
        // Any create/update/delete invalidates the shared cache automatically.
        static::saved(fn () => self::flushCache());
        static::deleted(fn () => self::flushCache());
    }
}
