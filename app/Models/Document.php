<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Document extends Model
{
    // Audited: sharing with the client, un-sharing and deleting are recorded
    // (who published what to the portal, and when). `file_path` is never
    // audited — Concerns\Audited excludes it for every model.
    use HasFactory, HasUuids, Concerns\Audited, Concerns\ScopedVisibility;

    /**
     * Restrict to documents the user may see. Scope 'own' = documents on a case
     * he handles (responsible lawyer or team member). The SQL twin of
     * DocumentPolicy::view(); a document with no case is never 'own'.
     */
    public function scopeVisibleTo($query, User $user)
    {
        return $this->applyVisibility($query, $user, 'documents.view',
            fn ($q) => LegalCase::whereCaseHandledBy($q, $user, 'documents.case_id'));
    }

    /** The document's case with a trustworthy `lawyer_id` (see LegalCase::caseOf()). */
    public function caseForAccess(): ?LegalCase
    {
        if (! $this->relationLoaded('case')) {
            return $this->case;
        }

        return LegalCase::caseOf($this->getRelation('case'), $this->case_id);
    }

    /**
     * The storage path never crosses the wire (CLAUDE.md, private file storage).
     * Read pages ship a shaped payload; this is the second guard, for the day
     * a refactor hands the raw model to a page. Server code still reads the
     * attribute — $hidden only affects serialisation.
     */
    protected $hidden = ['file_path'];

    protected $fillable = [
        'case_id', 'uploaded_by', 'name', 'file_path',
        'file_type', 'file_size', 'is_client_upload', 'is_shared_with_client',
    ];

    protected function casts(): array
    {
        return [
            'is_client_upload'      => 'boolean',
            'is_shared_with_client' => 'boolean',
        ];
    }

    public function case(): BelongsTo
    {
        return $this->belongsTo(LegalCase::class, 'case_id');
    }

    public function uploader(): BelongsTo
    {
        return $this->belongsTo(User::class, 'uploaded_by');
    }
}
