<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Receipt extends Model
{
    use HasFactory, HasUuids, Concerns\Audited, Concerns\ScopedVisibility;

    /**
     * Receipts the user may open — the same rule as the invoice they settle
     * (ReceiptPolicy::view delegates to InvoicePolicy::view).
     */
    public function scopeVisibleTo($query, User $user)
    {
        return $this->applyVisibility($query, $user, 'finance.invoices.view',
            fn ($q) => $q->whereHas('invoice.contract.case', fn ($c) => $c->where('lawyer_id', $user->id)));
    }

    protected $fillable = [
        'receipt_number', 'invoice_id', 'client_id', 'created_by',
        'amount_collected', 'payment_method', 'paid_at',
        'reference_number', 'notes',
    ];

    protected function casts(): array
    {
        return [
            // payment_method is DB-backed master data (lookups.payment_method).
            'amount_collected' => 'decimal:2',
            'paid_at'          => 'date',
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

    public function recorder(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
