<?php

namespace App\Policies;

use App\Models\Document;
use App\Models\User;
use App\Policies\Concerns\ScopedAuthorization;

/**
 * Every action on ONE document starts from `view`: `documents.view` and the
 * document's case being one the user may see at that scope ('own' = the
 * responsible lawyer or a team member — the PHP twin of
 * Document::scopeVisibleTo). A document with no case is visible to nobody
 * through this policy (the controller answers 404 before asking).
 */
class DocumentPolicy
{
    use ScopedAuthorization;

    /** Who may browse the office-wide documents library. */
    public function viewAny(User $user): bool
    {
        return $user->hasPermission('documents.view');
    }

    /** Download / see one document. */
    public function view(User $user, Document $document): bool
    {
        if ($document->case_id === null) {
            return false;
        }

        return $this->allow($user, 'documents.view',
            fn () => $document->caseForAccess()?->isHandledBy($user) ?? false);
    }

    public function create(User $user): bool
    {
        return $user->hasPermission('documents.create');
    }

    public function delete(User $user, Document $document): bool
    {
        // Manager/admin may delete any document; anyone else only their own upload
        // — and only a document they can see at all.
        return ($user->hasPermission('documents.deleteAny') || $document->uploaded_by === $user->id)
            && $this->view($user, $document);
    }

    /**
     * Without a document (`can('toggleShare', Document::class)`) this answers
     * "may the user share documents at all", which drives the buttons; with
     * one, the document must also be visible to him.
     */
    public function toggleShare(User $user, ?Document $document = null): bool
    {
        if (! $user->hasPermission('documents.toggleShare')) {
            return false;
        }

        return $document === null || $this->view($user, $document);
    }
}
