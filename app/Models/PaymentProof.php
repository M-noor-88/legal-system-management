<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A file/image a client uploads against an invoice as proof of payment
 * (e.g. a bank-transfer receipt). Reviewed by the office to confirm payment.
 */
class PaymentProof extends Model
{
    use HasFactory, HasUuids;

    /**
     * The storage path never crosses the wire (CLAUDE.md, private file storage).
     * Read pages ship a shaped payload; this is the second guard, for the day
     * a refactor hands the raw model to a page. Server code still reads the
     * attribute — $hidden only affects serialisation.
     */
    protected $hidden = ['file_path'];

    protected $fillable = [
        'invoice_id', 'client_id', 'file_path', 'original_name', 'file_type', 'file_size', 'note',
    ];

    protected function casts(): array
    {
        return [
            'file_size' => 'integer',
        ];
    }

    public function invoice(): BelongsTo
    {
        return $this->belongsTo(Invoice::class);
    }

    public function client(): BelongsTo
    {
        return $this->belongsTo(Client::class);
    }
}
