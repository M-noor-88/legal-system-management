<?php

namespace App\Policies;

use App\Models\CaseNote;
use App\Models\LegalCase;
use App\Models\User;
use App\Policies\Concerns\ScopedAuthorization;

/**
 * Scope 'own' on a case has TWO owners, by design:
 *
 *   view, addNote                         → the responsible lawyer OR a team member
 *                                           (LegalCase::isHandledBy — the PHP twin of
 *                                           LegalCase::scopeVisibleTo)
 *   update, close, addParty, manageTeam   → the responsible lawyer only
 *
 * A team member works ON the file (reads it, writes notes on it) but does not
 * re-shape it.
 */
class CasePolicy
{
    use ScopedAuthorization;

    public function viewAny(User $user): bool
    {
        return $user->hasPermission('cases.viewAny');
    }

    public function view(User $user, LegalCase $case): bool
    {
        return $this->allow($user, 'cases.view', fn () => $case->isHandledBy($user));
    }

    public function create(User $user): bool
    {
        return $user->hasPermission('cases.create');
    }

    public function update(User $user, LegalCase $case): bool
    {
        return $this->allow($user, 'cases.update', $case->isLawyer($user));
    }

    public function close(User $user, LegalCase $case): bool
    {
        return $this->allow($user, 'cases.close', $case->isLawyer($user));
    }

    public function addParty(User $user, LegalCase $case): bool
    {
        return $this->allow($user, 'cases.addParty', $case->isLawyer($user));
    }

    public function addNote(User $user, LegalCase $case): bool
    {
        return $this->allow($user, 'cases.addNote', fn () => $case->isHandledBy($user));
    }

    public function manageTeam(User $user, LegalCase $case): bool
    {
        return $this->allow($user, 'cases.manageTeam', $case->isLawyer($user));
    }

    /**
     * A note is deleted by its author only (SEC-19) — holding `cases.addNote`
     * lets a user write on the file, not erase what a colleague wrote on it.
     */
    public function deleteNote(User $user, LegalCase $case, CaseNote $note): bool
    {
        return $note->case_id === $case->id
            && $note->user_id === $user->id
            && $this->addNote($user, $case);
    }
}
