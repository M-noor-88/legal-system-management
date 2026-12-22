<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * A named representative inside a client company. Reference data only — the
 * company authenticates as a single `clients` row (D-11), so this model has no
 * password and no guard. It IS audited (Concerns\Audited): who the office
 * records as speaking for a company — and which of them is primary — is a fact
 * a dispute can turn on.
 */
class ClientContact extends Model
{
    use HasFactory, HasUuids, Concerns\Audited;

    protected $fillable = [
        'client_id', 'name', 'position', 'phone', 'email', 'is_primary',
    ];

    protected function casts(): array
    {
        return [
            'is_primary' => 'boolean',
        ];
    }

    public function client(): BelongsTo
    {
        return $this->belongsTo(Client::class);
    }

    public function legalRequests(): HasMany
    {
        return $this->hasMany(LegalRequest::class, 'contact_id');
    }
}
