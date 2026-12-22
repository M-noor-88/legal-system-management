<?php

namespace App\Enums;

enum HearingResult: string
{
    case Heard          = 'heard';
    case Postponed      = 'postponed';
    case Reserved       = 'reserved';
    case JudgmentIssued = 'judgment_issued';

    public function label(): string
    {
        return match($this) {
            self::Heard          => 'تم سماع المرافعة',
            self::Postponed      => 'تأجيل',
            self::Reserved       => 'حجز للحكم',
            self::JudgmentIssued => 'النطق بالحكم',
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
