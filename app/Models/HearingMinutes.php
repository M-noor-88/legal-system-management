<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class HearingMinutes extends Model
{
    use HasUuids;

    protected $fillable = [
        'hearing_id', 'result', 'client_attendance',
        'proceedings', 'court_decision', 'next_action', 'next_hearing_at',
    ];

    protected function casts(): array
    {
        return [
            // result + client_attendance are DB-backed master data (lookups).
            'next_hearing_at'   => 'datetime',
        ];
    }

    public function hearing(): BelongsTo
    {
        return $this->belongsTo(Hearing::class);
    }
}
