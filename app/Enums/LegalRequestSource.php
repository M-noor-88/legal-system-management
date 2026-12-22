<?php

namespace App\Enums;

/**
 * Where a legal request came from. Code-owned (D-05): the set is closed by
 * definition — a request is either typed in by the office or submitted by the
 * company through its portal, and each path has different server-side rules.
 */
enum LegalRequestSource: string
{
    case Staff  = 'staff';
    case Portal = 'portal';

    public function label(): string
    {
        return match($this) {
            self::Staff  => 'تسجيل من المكتب',
            self::Portal => 'وارد من بوابة الشركة',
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
