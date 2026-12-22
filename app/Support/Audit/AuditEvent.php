<?php

namespace App\Support\Audit;

use Illuminate\Database\Eloquent\Model;
use InvalidArgumentException;

/**
 * A NAMED event in the audit trail — for state changes that a field diff does
 * not explain on its own (roadmap §2, principle 11). "status: active → closed"
 * is a diff; «إغلاق القضية — النتيجة: كسب — بواسطة …» is an event.
 *
 * The event names are a closed list with their Arabic labels in one place, so
 * the activity page never shows a raw English verb (ADV-09) and a typo in a
 * service cannot invent a new event silently.
 */
final class AuditEvent
{
    /** event key => Arabic label */
    public const EVENTS = [
        'transitioned' => 'تغيير الحالة',
        'assigned'     => 'إسناد',
        'reassigned'   => 'إعادة إسناد',
        'closed'       => 'إغلاق',
        'reopened'     => 'إعادة فتح',
        'suspended'    => 'تعليق',
        'resumed'      => 'استئناف',
        'cancelled'    => 'إلغاء',
        'approved'     => 'اعتماد',
        'rejected'     => 'رفض',
        'voided'       => 'إبطال',
        'shared'       => 'مشاركة مع العميل',
        'unshared'     => 'إلغاء المشاركة',

        // Accounts and roles (R1). A password event never carries the password.
        'role_assigned'    => 'تغيير الدور',
        'activated'        => 'تفعيل الحساب',
        'deactivated'      => 'تعطيل الحساب',
        'password_set'     => 'تعيين كلمة المرور من الإدارة',
        'password_changed' => 'تغيير كلمة المرور',
        'password_reset'   => 'استعادة كلمة المرور',
        'role_created'     => 'إنشاء دور',
        'role_updated'     => 'تعديل صلاحيات الدور',
        'role_deleted'     => 'حذف دور',
    ];

    /**
     * @param  array<string, mixed>  $properties  what the event carries (reason, from/to, outcome …)
     */
    public static function record(Model $subject, string $event, ?Model $actor = null, array $properties = []): void
    {
        $label = self::EVENTS[$event]
            ?? throw new InvalidArgumentException("Unknown audit event [{$event}] — add it to AuditEvent::EVENTS with its Arabic label.");

        $log = activity()->performedOn($subject)->event($event)->withProperties($properties);

        // An explicit actor wins; otherwise Spatie resolves the authenticated one.
        if ($actor !== null) {
            $log->causedBy($actor);
        }

        $log->log($label);
    }

    public static function label(string $event): string
    {
        return self::EVENTS[$event] ?? $event;
    }
}
