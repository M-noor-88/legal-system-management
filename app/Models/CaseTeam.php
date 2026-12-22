<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A member of a case's team. Since the team became real access (scope 'own'
 * on cases.view / hearings.view / tasks.view / documents.view / cases.addNote
 * reads it), adding or removing a member is a grant of access — audited.
 */
class CaseTeam extends Model
{
    use HasUuids, Concerns\Audited;

    protected $table = 'case_team';

    protected $fillable = ['case_id', 'user_id', 'role_in_case', 'assigned_at'];

    protected function casts(): array
    {
        return ['assigned_at' => 'datetime'];
    }

    /** `assigned_at` is re-stamped on every re-add; the diff is who and in what role. */
    protected function notAudited(): array
    {
        return ['assigned_at'];
    }

    public function case(): BelongsTo
    {
        return $this->belongsTo(LegalCase::class, 'case_id');
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
