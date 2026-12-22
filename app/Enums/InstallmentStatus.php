<?php

namespace App\Enums;

enum InstallmentStatus: string
{
    case Pending  = 'pending';
    case Invoiced = 'invoiced';
    case Paid     = 'paid';

    public function label(): string
    {
        return match($this) {
            self::Pending  => 'معلّقة',
            self::Invoiced => 'صدرت فاتورتها',
            self::Paid     => 'مدفوعة',
        };
    }
}
