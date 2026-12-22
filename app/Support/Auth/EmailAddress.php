<?php

namespace App\Support\Auth;

use Illuminate\Http\Request;

/**
 * SEC-29 — one spelling of an e-mail address: trimmed, lower case.
 *
 * Applied on the way IN — the models' mutator, and the request before
 * `validate()` so the `unique` rule and the sign-in lookup compare the same
 * spelling the database holds. The unique index on lower(email) is the
 * guarantee behind both.
 */
final class EmailAddress
{
    public static function normalise(mixed $value): mixed
    {
        return is_string($value) ? mb_strtolower(trim($value)) : $value;
    }

    /** Rewrite the request's `email` input in place, before it is validated. */
    public static function normaliseRequest(Request $request, string $field = 'email'): void
    {
        if ($request->has($field)) {
            $request->merge([$field => self::normalise($request->input($field))]);
        }
    }
}
