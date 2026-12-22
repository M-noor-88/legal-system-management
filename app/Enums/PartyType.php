<?php

namespace App\Enums;

enum PartyType: string
{
    case Individual = 'individual';
    case Company    = 'company';
    case government = 'government';
    public function label(): string
    {
        return match($this) {
            self::Individual => 'فرد',
            self::Company    => 'شركة',
            self::government => 'حكومي',
        };
    }
}
