<?php

namespace App\Enums;

/**
 * Lifecycle of a company obligation (D-13) — code-owned, not master data.
 *
 * `overdue` is not something anyone selects: the daily `obligations:mark-overdue`
 * sweep computes it from `due_date`, exactly as `tasks` already does. It is kept
 * as a stored status rather than derived on read so the list screens can filter
 * and index on it, and so the figure a manager sees matches the figure the
 * reminder pipeline acts on.
 *
 * `done` is the only status that can generate work: closing a recurring
 * obligation creates its next cycle (ObligationService::complete).
 */
enum ObligationStatus: string
{
    case Open      = 'open';
    case Overdue   = 'overdue';
    case Done      = 'done';
    case Cancelled = 'cancelled';

    public function label(): string
    {
        return match($this) {
            self::Open      => 'مفتوح',
            self::Overdue   => 'متأخر',
            self::Done      => 'منجز',
            self::Cancelled => 'ملغى',
        };
    }

    /** @return list<array{value:string, name:string}> */
    public static function options(): array
    {
        return array_map(
            fn (self $case) => ['value' => $case->value, 'name' => $case->label()],
            self::cases(),
        );
    }

    /**
     * Still needs someone to act. Drives the overdue sweep, the reminder scope
     * and the "open" figures — one definition, so the three cannot disagree.
     */
    public function isLive(): bool
    {
        return in_array($this, [self::Open, self::Overdue], true);
    }

    /** @return list<string> */
    public static function liveValues(): array
    {
        return array_values(array_map(
            fn (self $case) => $case->value,
            array_filter(self::cases(), fn (self $case) => $case->isLive()),
        ));
    }
}
