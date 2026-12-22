<?php

namespace App\Enums;

enum TaskPriority: string
{
    case High   = 'high';
    case Medium = 'medium';
    case Low    = 'low';

    public function label(): string
    {
        return match($this) {
            self::High   => 'عالية',
            self::Medium => 'متوسطة',
            self::Low    => 'منخفضة',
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
