<?php

namespace App\Enums;

use App\Support\State\HasTransitions;

/**
 * Lifecycle of a legal (advisory) request — code-owned, NOT master data (D-05).
 *
 * The status drives real behaviour: which action buttons appear, when the
 * approval step is offered, whether the request may become a case, and what the
 * company sees in the portal. A status an admin invented from the master-data
 * screen would carry none of that, so this stays an enum.
 *
 * `allowedTransitions()` is the single source of truth for the state machine;
 * LegalRequestService::transition() is the only writer of the column.
 */
enum LegalRequestStatus: string
{
    use HasTransitions;

    case New          = 'new';
    case InProgress    = 'in_progress';
    case UnderReview   = 'under_review';
    case PendingClient = 'pending_client';
    case Completed     = 'completed';
    case Converted     = 'converted';
    case Cancelled     = 'cancelled';

    public function label(): string
    {
        return match($this) {
            self::New           => 'جديد',
            self::InProgress    => 'قيد التنفيذ',
            self::UnderReview   => 'بانتظار الاعتماد الداخلي',
            self::PendingClient => 'بانتظار اعتماد الشركة',
            self::Completed     => 'منجز',
            self::Converted     => 'محوّل إلى قضية',
            self::Cancelled     => 'ملغى',
        };
    }

    public static function options(): array
    {
        return array_map(
            fn (self $case) => ['value' => $case->value, 'name' => $case->label()],
            self::cases(),
        );
    }

    /**
     * The statuses this one may move to (D-05). Everything absent is refused —
     * including a self-transition, which is always a bug rather than a no-op.
     *
     * Note `under_review → in_progress` and `pending_client → in_progress`:
     * rejection is NOT a terminal state in advisory work, it is rework. The
     * reason is kept on the request (and, from S5, as a system comment) so a
     * later rejection does not erase the earlier one.
     *
     * @return list<self>
     */
    public function allowedTransitions(): array
    {
        return match($this) {
            self::New           => [self::InProgress, self::Cancelled],
            self::InProgress    => [self::UnderReview, self::Converted, self::Cancelled],
            self::UnderReview   => [self::PendingClient, self::Completed, self::InProgress],
            self::PendingClient => [self::Completed, self::InProgress],
            self::Completed     => [self::Converted],
            self::Converted,
            self::Cancelled     => [],
        };
    }

    // canTransitionTo(), isFinal() and assertTransitionTo() come from
    // HasTransitions — derived from the table above, never listed separately.
}
