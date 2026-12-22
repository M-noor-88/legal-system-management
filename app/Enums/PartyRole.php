<?php

namespace App\Enums;

enum PartyRole: string
{
    case Plaintiff   = 'plaintiff';
    case Defendant   = 'defendant';
    case ThirdParty  = 'third_party';
    case Witness     = 'witness';
    case Expert      = 'expert';

    public function label(): string
    {
        return match($this) {
            self::Plaintiff  => 'مدّعٍ',
            self::Defendant  => 'مدّعى عليه',
            self::ThirdParty => 'طرف ثالث',
            self::Witness    => 'شاهد',
            self::Expert     => 'خبير',
        };
    }
}
