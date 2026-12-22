<?php

namespace App\Enums;

enum HearingType: string
{
    case Preliminary = 'preliminary';
    case Pleading    = 'pleading';
    case Judgment    = 'judgment';
    case Appeal      = 'appeal';
    case Execution   = 'execution';

    public function label(): string
    {
        return match($this) {
            self::Preliminary => 'تمهيدية',
            self::Pleading    => 'مرافعة',
            self::Judgment    => 'نطق بالحكم',
            self::Appeal      => 'استئناف',
            self::Execution   => 'تنفيذ',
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
