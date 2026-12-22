<?php

namespace App\Support\Http;

use Illuminate\Support\Carbon;
use Illuminate\Support\Str;
use Throwable;

/**
 * Reading a list's query string without trusting it (DATA-09, roadmap R0).
 *
 * Every helper returns null for anything malformed, so a filter is simply
 * ignored instead of reaching PostgreSQL — where a non-UUID compared with a
 * uuid column, or a non-date with a date, is SQLSTATE 22P02: a 500 page for a
 * hand-edited URL. Arrays (`?search[]=x`) are malformed too.
 *
 * Copied verbatim from the private helpers that CaseDocket, ClientDirectory
 * and HearingSchedule each carried; they now share this one.
 */
final class ListFilters
{
    /** Trimmed text, cut to $max characters, or null when empty or not a string. */
    public static function text(mixed $value, int $max = 100): ?string
    {
        return is_string($value) && trim($value) !== '' ? mb_substr(trim($value), 0, $max) : null;
    }

    public static function uuid(mixed $value): ?string
    {
        return is_string($value) && Str::isUuid($value) ? $value : null;
    }

    /** @param  list<string>  $allowed */
    public static function oneOf(mixed $value, array $allowed): ?string
    {
        return is_string($value) && in_array($value, $allowed, true) ? $value : null;
    }

    /** A SMALLINT key (courts, office settings) — anything else is ignored, not handed to PostgreSQL. */
    public static function smallintId(mixed $value): ?int
    {
        return is_string($value) && ctype_digit($value) && (int) $value > 0 && (int) $value <= 32767 ? (int) $value : null;
    }

    /** A calendar day in Y-m-d — and a real one (2026-02-30 is refused). */
    public static function date(mixed $value): ?string
    {
        if (! is_string($value) || ! preg_match('/^\d{4}-\d{2}-\d{2}$/', $value)) {
            return null;
        }

        try {
            return Carbon::createFromFormat('!Y-m-d', $value)->format('Y-m-d') === $value ? $value : null;
        } catch (Throwable) {
            return null;
        }
    }

    public static function boolean(mixed $value): ?bool
    {
        return is_string($value) || is_bool($value) || is_int($value)
            ? filter_var($value, FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE)
            : null;
    }
}
