<?php

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * The submitted id names a row that belongs to THIS client (roadmap §2,
 * principle 7). `exists:` alone proves the row exists — not that it is the
 * same client's. That gap let an invoice reference another client's contract
 * (SEC-14) and a request link another company's contract (SEC-13).
 *
 *   'contract_id' => ['nullable', new BelongsToClient('fee_contracts', $clientId)]
 *
 * The service re-checks with Ownership::assertSameClient() — two guards,
 * because a form is not the only way a write arrives.
 */
final class BelongsToClient implements ValidationRule
{
    public function __construct(
        private readonly string $table,
        private readonly ?string $clientId,
        private readonly string $clientColumn = 'client_id',
    ) {}

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if ($value === null || $value === '') {
            return;
        }

        $belongs = is_string($value)
            && Str::isUuid($value)
            && $this->clientId !== null
            && DB::table($this->table)->where('id', $value)->where($this->clientColumn, $this->clientId)->exists();

        if (! $belongs) {
            $fail('حقل :attribute لا يخص هذا العميل.');
        }
    }
}
