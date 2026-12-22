<?php

namespace App\Enums;

enum ContractType: string
{
    case Fixed      = 'fixed';
    case Percentage = 'percentage';
    case Hourly     = 'hourly';
    case Mixed      = 'mixed';

    public function label(): string
    {
        return match($this) {
            self::Fixed      => 'مبلغ مقطوع',
            self::Percentage => 'نسبة من المحكوم به',
            self::Hourly     => 'بالساعة',
            self::Mixed      => 'مختلط',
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
