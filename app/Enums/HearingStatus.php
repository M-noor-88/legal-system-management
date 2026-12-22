<?php

namespace App\Enums;

use App\Support\State\HasTransitions;

/**
 * A sitting is scheduled, then either held (its minutes recorded —
 * HearingService::recordMinutes) or cancelled (HearingService::cancel, or the
 * case closing — CaseService::close). Both ends are final: a held sitting is
 * the record of what happened, a cancelled one stays in the file read-only.
 */
enum HearingStatus: string
{
    use HasTransitions;

    case Scheduled  = 'scheduled';
    case Completed  = 'completed';
    case Cancelled  = 'cancelled';

    /** @return list<self> */
    public function allowedTransitions(): array
    {
        return match ($this) {
            self::Scheduled => [self::Completed, self::Cancelled],
            self::Completed,
            self::Cancelled => [],
        };
    }

    /**
     * A held hearing is «منعقدة» — what the court roll calls it, and what the
     * dashboard, the portal and the hearing pages all say. «مكتملة» belongs to
     * tasks and contracts.
     */
    public function label(): string
    {
        return match($this) {
            self::Scheduled => 'قادمة',
            self::Completed => 'منعقدة',
            self::Cancelled => 'ملغاة',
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
