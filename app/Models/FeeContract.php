<?php

namespace App\Models;

use App\Enums\ContractStatus;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class FeeContract extends Model
{
    use HasFactory, HasUuids, Concerns\Audited, Concerns\ScopedVisibility;

    /** Approved by the client from the portal — `client_approved_at` is their own click. */
    public const VIA_PORTAL = 'portal';

    /** Approval recorded by the office — `approved_by` names who; `client_approved_at` stays null. */
    public const VIA_OFFICE = 'office';

    protected $fillable = [
        'contract_number', 'client_id', 'case_id', 'type',
        'amount', 'tax_inclusive', 'installments_count',
        'status', 'terms', 'client_approved_at', 'rejection_reason',
        'approved_by', 'approved_via', 'approved_at',
    ];

    protected function casts(): array
    {
        return [
            // type is DB-backed master data (lookups.contract_type).
            'status'             => ContractStatus::class,
            'amount'             => 'decimal:2',
            'tax_inclusive'      => 'boolean',
            'client_approved_at' => 'datetime',
            'approved_at'        => 'datetime',
        ];
    }

    /**
     * Contracts the user may see — the same rule as FeeContractPolicy::view:
     * scope 'own' → a contract tied to one of the user's cases. Fails closed.
     */
    public function scopeVisibleTo($query, User $user)
    {
        return $this->applyVisibility($query, $user, 'finance.contracts.view',
            fn ($q) => $q->whereHas('case', fn ($c) => $c->where('lawyer_id', $user->id)));
    }

    public function approver(): BelongsTo
    {
        return $this->belongsTo(User::class, 'approved_by');
    }

    public function client(): BelongsTo
    {
        return $this->belongsTo(Client::class);
    }

    public function case(): BelongsTo
    {
        return $this->belongsTo(LegalCase::class, 'case_id');
    }

    public function installments(): HasMany
    {
        return $this->hasMany(ContractInstallment::class, 'contract_id')->orderBy('installment_number');
    }

    public function invoices(): HasMany
    {
        return $this->hasMany(Invoice::class, 'contract_id');
    }
}
