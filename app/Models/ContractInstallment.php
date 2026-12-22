<?php

namespace App\Models;

use App\Enums\InstallmentStatus;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;

class ContractInstallment extends Model
{
    use HasFactory, HasUuids, Concerns\Audited;

    protected $fillable = [
        'contract_id', 'installment_number', 'amount_before_tax',
        'tax_amount', 'total_amount', 'due_condition', 'due_date', 'status',
    ];

    protected function casts(): array
    {
        return [
            'status'          => InstallmentStatus::class,
            'amount_before_tax' => 'decimal:2',
            'tax_amount'      => 'decimal:2',
            'total_amount'    => 'decimal:2',
            'due_date'        => 'date',
        ];
    }

    public function contract(): BelongsTo
    {
        return $this->belongsTo(FeeContract::class, 'contract_id');
    }

    public function invoice(): HasOne
    {
        return $this->hasOne(Invoice::class, 'installment_id');
    }
}
