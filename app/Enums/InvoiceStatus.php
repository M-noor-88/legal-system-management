<?php

namespace App\Enums;

enum InvoiceStatus: string
{
    case Draft         = 'draft';
    case Sent          = 'sent';
    case PartiallyPaid = 'partially_paid';
    case Paid          = 'paid';
    case Overdue       = 'overdue';

    public function label(): string
    {
        return match($this) {
            self::Draft         => 'مسودة',
            self::Sent          => 'مرسلة',
            self::PartiallyPaid => 'مدفوعة جزئياً',
            self::Paid          => 'مدفوعة',
            self::Overdue       => 'متأخرة',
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
