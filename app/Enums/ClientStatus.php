<?php

namespace App\Enums;

enum ClientStatus: string
{
    case Active    = 'active';
    case Inactive  = 'inactive';
    case Suspended = 'suspended';

    public function label(): string
    {
        return match($this) {
            self::Active    => 'نشط',
            self::Inactive  => 'غير نشط',
            self::Suspended => 'موقوف',
        };
    }

    /**
     * May a client in this state sign in to the portal?
     *
     * ⭐ A SECOND gate beside `portal_active`, answering a different question.
     * `portal_active` is «هل أُعطي هذا العميل حساباً؟» — a setting the office
     * turns on once. This is «هل علاقتنا بهذا العميل قائمة اليوم؟» — a fact
     * about the relationship. Suspending a client without also remembering to
     * untick a checkbox elsewhere must be enough to shut the door, or the two
     * settings drift and the stricter one loses.
     *
     * `inactive` deliberately still admits: it means dormant, not halted, and a
     * client with no open matter may still read their own closed file.
     * `suspended` is the deliberate stop, and it is the one that refuses.
     */
    public function allowsPortalLogin(): bool
    {
        return $this !== self::Suspended;
    }
}
