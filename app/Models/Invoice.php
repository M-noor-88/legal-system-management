<?php

namespace App\Models;

use App\Enums\InvoiceStatus;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Invoice extends Model
{
    use HasFactory, HasUuids, SoftDeletes, Concerns\Audited, Concerns\ScopedVisibility;

    protected $fillable = [
        'invoice_number', 'client_id', 'contract_id', 'installment_id',
        'issued_at', 'due_at', 'subtotal', 'tax_amount', 'total',
        'status', 'notes', 'last_reminder_sent_at',
    ];

    /**
     * Invoices the user may open — the list-screen twin of InvoicePolicy::view:
     * scope 'own' = an invoice whose contract is on one of the user's cases.
     */
    public function scopeVisibleTo($query, User $user)
    {
        return $this->applyVisibility($query, $user, 'finance.invoices.view',
            fn ($q) => $q->whereHas('contract.case', fn ($c) => $c->where('lawyer_id', $user->id)));
    }

    /** The reminder stamp is bookkeeping the job writes, not a change somebody made. */
    protected function notAudited(): array
    {
        return ['last_reminder_sent_at'];
    }

    protected function casts(): array
    {
        return [
            'status'    => InvoiceStatus::class,
            'subtotal'  => 'decimal:2',
            'tax_amount' => 'decimal:2',
            'total'     => 'decimal:2',
            'issued_at' => 'date',
            'due_at'    => 'date',
            'last_reminder_sent_at' => 'datetime',
        ];
    }

    public function client(): BelongsTo
    {
        return $this->belongsTo(Client::class);
    }

    public function contract(): BelongsTo
    {
        return $this->belongsTo(FeeContract::class, 'contract_id');
    }

    public function installment(): BelongsTo
    {
        return $this->belongsTo(ContractInstallment::class, 'installment_id');
    }

    public function items(): HasMany
    {
        return $this->hasMany(InvoiceItem::class)->orderBy('sort_order');
    }

    public function receipts(): HasMany
    {
        return $this->hasMany(Receipt::class);
    }

    public function paymentProofs(): HasMany
    {
        return $this->hasMany(PaymentProof::class);
    }

    public function scopeOverdue($query)
    {
        return $query->where('due_at', '<', now()->toDateString())
                     ->whereNotIn('status', [InvoiceStatus::Paid->value]);
    }
}
