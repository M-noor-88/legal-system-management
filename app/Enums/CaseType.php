<?php

namespace App\Enums;

enum CaseType: string
{
    case Commercial      = 'commercial';
    case Labor           = 'labor';
    case PersonalStatus  = 'personal_status';
    case Criminal        = 'criminal';
    case Administrative  = 'administrative';
    case RealEstate      = 'real_estate';
    case Execution       = 'execution';

    public function label(): string
    {
        return match($this) {
            self::Commercial     => 'تجارية',
            self::Labor          => 'عمالية',
            self::PersonalStatus => 'أحوال شخصية',
            self::Criminal       => 'جزائية',
            self::Administrative => 'إدارية',
            self::RealEstate     => 'عقارية',
            self::Execution      => 'تنفيذ',
        };
    }
}
