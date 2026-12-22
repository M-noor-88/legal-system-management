<?php

namespace App\Policies;

use App\Models\Client;
use App\Models\User;
use App\Policies\Concerns\ScopedAuthorization;

/**
 * Two permission families guard the same row, deliberately.
 *
 *  · `clients.*`            — the ADMINISTRATIVE file: registry data, portal
 *                             access, sessions, the cases we run for them.
 *  · `advisory.companies.*` — the LEGAL file: representatives, our standing
 *                             legal team, advisory requests and contracts.
 *
 * They are not redundant. A secretary maintains client records but is not on
 * any legal team; an adviser works the legal file of two companies and has no
 * business editing anyone's portal password. Hence the separate abilities below
 * rather than reusing view()/update().
 *
 * Both live here because a company file IS a `clients` row (D-11 forbids a
 * second company entity), and Laravel allows exactly one policy per model.
 */
class ClientPolicy
{
    use ScopedAuthorization;

    public function viewAny(User $user): bool
    {
        return $user->hasPermission('clients.viewAny');
    }

    public function view(User $user, Client $client): bool
    {
        return $user->hasPermission('clients.view');
    }

    public function create(User $user): bool
    {
        return $user->hasPermission('clients.create');
    }

    public function update(User $user, Client $client): bool
    {
        return $user->hasPermission('clients.update');
    }

    /* ── Advisory: the corporate legal file ─────────────────────────────── */

    public function viewAnyAdvisory(User $user): bool
    {
        return $user->hasPermission('advisory.companies.viewAny');
    }

    /**
     * Scope 'own' for a company means "I am on its legal team"
     * (`client_legal_team`) — the definition written into the permission
     * catalogue. Strict `in_array`: the ids are UUID strings, and a loose
     * comparison would make two different uuids equal if either ever became
     * numeric-looking.
     */
    public function viewAdvisory(User $user, Client $client): bool
    {
        return $this->allow(
            $user,
            'advisory.companies.view',
            in_array($client->id, $user->legalTeamClientIds(), true),
        );
    }

    /**
     * Editing representatives and team membership. Unscoped by design — the
     * catalogue marks `advisory.companies.manage` `scoped => false`, because
     * "manage only the teams I am already on" would mean nobody could ever add
     * the first member to a company.
     */
    public function manageAdvisory(User $user, Client $client): bool
    {
        return $user->hasPermission('advisory.companies.manage');
    }
}
