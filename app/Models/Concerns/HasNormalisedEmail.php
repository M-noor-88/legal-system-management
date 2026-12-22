<?php

namespace App\Models\Concerns;

use App\Support\Auth\EmailAddress;
use Illuminate\Database\Eloquent\Casts\Attribute;

/**
 * Stores `email` trimmed and in lower case, whoever writes it (SEC-29). The
 * accounts that sign in — User and Client — both carry it.
 */
trait HasNormalisedEmail
{
    protected function email(): Attribute
    {
        return Attribute::make(set: fn ($value) => EmailAddress::normalise($value));
    }
}
