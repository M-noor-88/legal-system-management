<?php

namespace App\Enums;

enum ClientAttendance: string
{
    case Present      = 'present';
    case Absent       = 'absent';
    case Represented  = 'represented';

    public function label(): string
    {
        return match($this) {
            self::Present     => 'حاضر',
            self::Absent      => 'غائب',
            self::Represented => 'ممثَّل بوكيل',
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
