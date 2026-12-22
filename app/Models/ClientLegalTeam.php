<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A staff member on a client company's standing legal team — the row that makes
 * `advisory.companies.view` with scope 'own' mean something. Same shape as
 * CaseTeam, one level up (per company rather than per case).
 *
 * Audited: adding or removing a member opens or closes that adviser's access to
 * the company file, its contracts and their files — a permission change in all
 * but name, so who did it and when must be on the record.
 */
class ClientLegalTeam extends Model
{
    use HasFactory, HasUuids, Concerns\Audited;

    protected $table = 'client_legal_team';

    protected $fillable = [
        'client_id', 'user_id', 'role_in_team',
    ];

    public function client(): BelongsTo
    {
        return $this->belongsTo(Client::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
