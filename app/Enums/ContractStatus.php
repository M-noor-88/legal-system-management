<?php

namespace App\Enums;

use App\Support\State\HasTransitions;

enum ContractStatus: string
{
    use HasTransitions;

    case PendingApproval = 'pending_approval';
    case Active          = 'active';
    case Rejected        = 'rejected';
    case Completed       = 'completed';
    case Cancelled       = 'cancelled';

    public function label(): string
    {
        return match($this) {
            self::PendingApproval => 'بانتظار موافقة العميل',
            self::Active          => 'ساري',
            self::Rejected        => 'مرفوض',
            self::Completed       => 'مكتمل',
            self::Cancelled       => 'ملغى',
        };
    }

    /**
     * The fee contract's state machine (R4). `completed` is reached only from
     * `active`, by ReceiptService's cascade when the last installment is paid;
     * a rejected contract is re-negotiated as a NEW contract, never revived.
     *
     * @return list<self>
     */
    public function allowedTransitions(): array
    {
        return match ($this) {
            self::PendingApproval => [self::Active, self::Rejected, self::Cancelled],
            self::Active          => [self::Completed, self::Cancelled],
            self::Rejected,
            self::Completed,
            self::Cancelled       => [],
        };
    }

    public static function options(): array
    {
        return array_map(
            fn (self $case) => ['value' => $case->value, 'name' => $case->label()],
            self::cases(),
        );
    }
}
