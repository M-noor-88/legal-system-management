<?php

namespace App\Policies;

use App\Models\AdvisoryContract;
use App\Models\User;
use App\Policies\Concerns\ScopedAuthorization;

/**
 * Authorization for a client company's own contracts (D-08).
 *
 * Ownership here is the THIRD definition of «own» in the advisory unit, and
 * deliberately so — the catalogue says each entity defines it by what the word
 * actually means for that record. A request is owned by its assignee, an
 * obligation by whoever is responsible for it, and a contract by the company's
 * standing legal team: nobody is «assigned» a contract, but the advisers who
 * look after that company are exactly the people who should read its archive.
 *
 * Note what is NOT here, as with LegalRequestPolicy: `delete`. The catalogue
 * defines no `advisory.contracts.delete`, on purpose. A contract is the anchor
 * of its own review history — delete it and several completed requests point at
 * nothing. It is archived instead, which is a stage.
 */
class AdvisoryContractPolicy
{
    use ScopedAuthorization;

    public function viewAny(User $user): bool
    {
        return $user->hasPermission('advisory.contracts.viewAny');
    }

    public function view(User $user, AdvisoryContract $contract): bool
    {
        return $this->allow($user, 'advisory.contracts.view', $this->isOnTeam($user, $contract));
    }

    public function create(User $user): bool
    {
        return $user->hasPermission('advisory.contracts.manage');
    }

    /**
     * Unscoped by design, matching ClientPolicy::manageAdvisory: the key is
     * declared unscoped in the catalogue, and "manage only the companies I am
     * already on the team of" would leave a newly registered company's contracts
     * unmanageable by anyone until somebody was added to a team that does not
     * exist yet.
     */
    public function update(User $user, AdvisoryContract $contract): bool
    {
        return $user->hasPermission('advisory.contracts.manage');
    }

    /** Taking a contract out of service — the archive IS the delete. */
    public function archive(User $user, AdvisoryContract $contract): bool
    {
        return $this->update($user, $contract);
    }

    /**
     * Stamping a draft as signed. Named rather than folded into update() so the
     * list screen asks the question it means; the answer is the same power,
     * because signing is one of the stages the edit form already sets.
     */
    public function sign(User $user, AdvisoryContract $contract): bool
    {
        return $this->update($user, $contract);
    }

    /**
     * Attaching or replacing the office's copy of the contract. Not derived from
     * view(): the file is what the company will download from its portal, so
     * putting one there is a publishing act, not a reading one.
     */
    public function manageFile(User $user, AdvisoryContract $contract): bool
    {
        return $this->update($user, $contract);
    }

    /** Reading the file follows reading the record. */
    public function downloadFile(User $user, AdvisoryContract $contract): bool
    {
        return $this->view($user, $contract);
    }

    /**
     * Strict comparison against the memoised id list (one query per HTTP
     * request, however many rows are checked). An adviser on no team matches
     * nothing, which is the honest answer.
     */
    private function isOnTeam(User $user, AdvisoryContract $contract): bool
    {
        return in_array($contract->client_id, $user->legalTeamClientIds(), true);
    }
}
