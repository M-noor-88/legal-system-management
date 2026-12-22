<?php

namespace App\Enums;

enum UserRole: string
{
    case OfficeManager = 'office_manager';
    case Secretary     = 'secretary';
    case Lawyer        = 'lawyer';
    case Accountant    = 'accountant';
    case SystemAdmin   = 'system_admin';

    public function label(): string
    {
        return match($this) {
            self::OfficeManager => 'مدير المكتب',
            self::Secretary     => 'سكرتير',
            self::Lawyer        => 'محامٍ',
            self::Accountant    => 'محاسب',
            self::SystemAdmin   => 'مدير النظام',
        };
    }

    public static function options(): array
    {
        return array_map(
            fn (self $role) => ['value' => $role->value, 'name' => $role->label()],
            self::cases(),
        );
    }
}
