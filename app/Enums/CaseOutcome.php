<?php

namespace App\Enums;

enum CaseOutcome: string
{
    case Won      = 'won';
    case Lost     = 'lost';
    case Settled  = 'settled';

    public function label(): string
    {
        return match($this) {
            self::Won     => 'فوز',
            self::Lost    => 'خسارة',
            self::Settled => 'تسوية',
        };
    }
}
