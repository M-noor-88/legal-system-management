<?php

namespace App\Models\Concerns;

use Illuminate\Support\Facades\DB;

/**
 * Company-level data scope for the advisory module.
 *
 * `advisory.companies.view` and `advisory.contracts.view` with scope 'own' mean
 * "the companies I am on the legal team of". Resolved naively that is one query
 * per row on every list and every policy check, so the answer is memoised for
 * the life of the request — same shape as HasPermissions::$permissionMapMemo.
 *
 * Memo, NOT cache: it is per-request state, so it cannot go stale the way a
 * cache entry in a long-lived queue worker would.
 *
 * First consumer is the company file (S4); it lands with `client_legal_team`
 * because the query and its index are part of that table's contract.
 */
trait HasAdvisoryScope
{
    /** @var list<string>|null */
    protected ?array $legalTeamMemo = null;

    /**
     * Client ids whose standing legal team this user belongs to. ONE query per
     * HTTP request no matter how many times it is called.
     *
     * @return list<string>
     */
    public function legalTeamClientIds(): array
    {
        return $this->legalTeamMemo ??= DB::table('client_legal_team')
            ->where('user_id', $this->id)
            ->pluck('client_id')
            ->all();
    }

    /** Forget the in-request memo (e.g. after the team membership changes). */
    public function forgetLegalTeamMemo(): void
    {
        $this->legalTeamMemo = null;
    }
}
