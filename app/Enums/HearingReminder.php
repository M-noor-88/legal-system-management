<?php

namespace App\Enums;

/**
 * Historical only — this enum does NOT drive hearing reminders. See
 * {@see TaskReminder} for the full story; the two are in the same position.
 *
 * The live lead time is `hearings.reminder_days` (smallint), consumed by
 * `reminders:hearings` → `SendHearingReminderJob`.
 *
 * The class survives because `2026_01_01_000017_create_notification_preferences_table`
 * references `HearingReminder::OneDay->value` as a column default and that
 * migration replays on every `migrate:fresh`.
 */
enum HearingReminder: string
{
    case OneDay   = '1_day';
    case TwoDays  = '2_days';
    case OneWeek  = '1_week';
    case Disabled = 'disabled';

    public function label(): string
    {
        return match($this) {
            self::OneDay   => 'قبل يوم',
            self::TwoDays  => 'قبل يومين',
            self::OneWeek  => 'قبل أسبوع',
            self::Disabled => 'معطّل',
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
