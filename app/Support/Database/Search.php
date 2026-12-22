<?php

namespace App\Support\Database;

use Illuminate\Contracts\Database\Query\Builder as BuilderContract;

/**
 * A free-text search across several columns, done the one safe way (DATA-08).
 *
 * Two bugs this exists to prevent:
 *  - an ungrouped `->where(a)->orWhere(b)` turns `filters AND a OR b` into
 *    `(filters AND a) OR b`, so typing in the search box silently drops every
 *    other filter — including a row scope (SEC-01 was exactly this);
 *  - `%` and `_` typed by the user are LIKE wildcards; escaped here so they
 *    match themselves.
 */
final class Search
{
    /**
     * Narrow $query to rows where ANY of $columns contains $term (ILIKE),
     * inside ONE grouped condition. A blank term leaves the query untouched.
     *
     * @template T of BuilderContract
     * @param  T  $query
     * @param  list<string>  $columns
     * @return T
     */
    public static function any(BuilderContract $query, array $columns, ?string $term): BuilderContract
    {
        $term = $term === null ? '' : trim($term);

        if ($term === '' || $columns === []) {
            return $query;
        }

        $like = self::contains($term);

        return $query->where(function ($group) use ($columns, $like) {
            foreach ($columns as $column) {
                $group->orWhere($column, 'ilike', $like);
            }
        });
    }

    /** `%term%` with the user's own `\`, `%` and `_` escaped. */
    public static function contains(string $term): string
    {
        return '%'.str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], $term).'%';
    }
}
