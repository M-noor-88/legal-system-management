<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A file attached to a legal request (D-10). Lives on the private `secure` disk;
 * `file_path` is an internal detail and is never serialised to the frontend.
 */
class RequestAttachment extends Model
{
    use HasFactory, HasUuids;

    /** Attachments the company may see — the office published them, or it uploaded them. */
    public function scopeShared(Builder $query): Builder
    {
        return $query->where('is_internal', false);
    }

    /**
     * The storage path never crosses the wire (CLAUDE.md, private file storage).
     * Read pages ship a shaped payload; this is the second guard, for the day
     * a refactor hands the raw model to a page. Server code still reads the
     * attribute — $hidden only affects serialisation.
     */
    protected $hidden = ['file_path'];

    protected $fillable = [
        'legal_request_id', 'uploaded_by_user_id', 'uploaded_by_client_id',
        'name', 'file_path', 'file_type', 'file_size', 'is_internal',
    ];

    /**
     * Defence in depth behind the column default: a staff upload that forgot to
     * set the flag is private, and only the portal controllers set it to false.
     */
    protected $attributes = [
        'is_internal' => true,
    ];

    protected function casts(): array
    {
        return [
            'is_internal' => 'boolean',
            'file_size'   => 'integer',
        ];
    }

    public function legalRequest(): BelongsTo
    {
        return $this->belongsTo(LegalRequest::class);
    }

    public function uploader(): BelongsTo
    {
        return $this->belongsTo(User::class, 'uploaded_by_user_id');
    }

    public function uploaderClient(): BelongsTo
    {
        return $this->belongsTo(Client::class, 'uploaded_by_client_id');
    }
}
