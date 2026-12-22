<?php

namespace App\Enums;

enum SaudiCity: string
{
    case Riyadh         = 'riyadh';
    case Jeddah         = 'jeddah';
    case Makkah         = 'makkah';
    case Madinah        = 'madinah';
    case Dammam         = 'dammam';
    case Khobar         = 'khobar';
    case Dhahran        = 'dhahran';
    case Taif           = 'taif';
    case Jubail         = 'jubail';
    case Yanbu          = 'yanbu';
    case Abha           = 'abha';
    case KhamisMushait  = 'khamis_mushait';
    case Tabuk          = 'tabuk';
    case Buraidah       = 'buraidah';
    case Hail           = 'hail';
    case Najran         = 'najran';
    case Jazan          = 'jazan';
    case Qatif          = 'qatif';
    case AlAhsa         = 'al_ahsa';
    case Kharj          = 'kharj';
    case Sakaka         = 'sakaka';
    case Arar           = 'arar';
    case Baha           = 'baha';
    case Unaizah        = 'unaizah';
    case Zulfi          = 'zulfi';
    case Majmaah        = 'majmaah';
    case Bisha          = 'bisha';

    public function label(): string
    {
        return match($this) {
            self::Riyadh        => 'الرياض',
            self::Jeddah        => 'جدة',
            self::Makkah        => 'مكة المكرمة',
            self::Madinah       => 'المدينة المنورة',
            self::Dammam        => 'الدمام',
            self::Khobar        => 'الخبر',
            self::Dhahran       => 'الظهران',
            self::Taif          => 'الطائف',
            self::Jubail        => 'الجبيل',
            self::Yanbu         => 'ينبع',
            self::Abha          => 'أبها',
            self::KhamisMushait => 'خميس مشيط',
            self::Tabuk         => 'تبوك',
            self::Buraidah      => 'بريدة',
            self::Hail          => 'حائل',
            self::Najran        => 'نجران',
            self::Jazan         => 'جازان',
            self::Qatif         => 'القطيف',
            self::AlAhsa        => 'الأحساء',
            self::Kharj         => 'الخرج',
            self::Sakaka        => 'سكاكا',
            self::Arar          => 'عرعر',
            self::Baha          => 'الباحة',
            self::Unaizah       => 'عنيزة',
            self::Zulfi         => 'الزلفي',
            self::Majmaah       => 'المجمعة',
            self::Bisha         => 'بيشة',
        };
    }

    public static function options(): array
    {
        return array_map(
            fn (self $city) => ['value' => $city->value, 'name' => $city->label()],
            self::cases(),
        );
    }
}
