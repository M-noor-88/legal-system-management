<?php

namespace App\Enums;

enum PaymentMethod: string
{
    case BankTransfer = 'bank_transfer';
    case Mada         = 'mada';
    case Cash         = 'cash';
    case Check        = 'check';

    public function label(): string
    {
        return match($this) {
            self::BankTransfer => 'تحويل بنكي',
            self::Mada         => 'شبكة مدى',
            self::Cash         => 'نقداً',
            self::Check        => 'شيك بنكي',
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
