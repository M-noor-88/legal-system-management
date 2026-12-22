<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CaseParty extends Model
{
    use HasUuids;

    // role + type are DB-backed master data (lookups.party_role / party_type).
    protected $fillable = [
        'case_id', 'name', 'role', 'type', 'phone', 'lawyer_name', 'notes',
    ];

    public function case(): BelongsTo
    {
        return $this->belongsTo(LegalCase::class, 'case_id');
    }
}
