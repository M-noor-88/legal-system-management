<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphTo;

/**
 * One entry in a legal request's timeline (D-12) — written by the office, by the
 * company, or by the system itself when the request changes state.
 */
class RequestComment extends Model
{
    use HasFactory, HasUuids;

    /**
     * Comments the company is allowed to see.
     *
     * Every portal read path goes through this — never a PHP filter after the
     * fetch. A collection filtered in memory has already been loaded, and one
     * forgotten `->all()` between the load and the filter leaks the lot.
     */
    public function scopeExternal(Builder $query): Builder
    {
        return $query->where('is_internal', false);
    }

    protected $fillable = [
        'legal_request_id', 'author_type', 'author_id', 'contact_id',
        'body', 'is_internal', 'is_system',
    ];

    protected function casts(): array
    {
        return [
            'is_internal' => 'boolean',
            'is_system'   => 'boolean',
        ];
    }

    public function legalRequest(): BelongsTo
    {
        return $this->belongsTo(LegalRequest::class);
    }

    /** A staff User or a client Client — see the migration for why it is a morph. */
    public function author(): MorphTo
    {
        return $this->morphTo();
    }

    /** Which representative inside the company wrote it, when the author is a Client. */
    public function contact(): BelongsTo
    {
        return $this->belongsTo(ClientContact::class, 'contact_id');
    }
}
