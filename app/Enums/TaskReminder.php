<?php

namespace App\Enums;

/**
 * Historical only — this enum does NOT drive task reminders.
 *
 * It backed `notification_preferences.task_due_reminder`, a per-user "remind me
 * N days before everything" setting that was never wired into the pipeline and
 * was dropped in `2026_07_27_000002_drop_reminder_schedule_from_notification_preferences`.
 *
 * The live lead time is `tasks.reminder_days` (smallint, 0–30), consumed by
 * `Task::scopeDueForReminder()` → `reminders:tasks` → `SendTaskReminderJob`.
 * It is per-task, not per-user, and expresses values this enum cannot (3 days,
 * 2 weeks) — so do not migrate the column onto this enum.
 *
 * The class survives because `2026_01_01_000017_create_notification_preferences_table`
 * still references `TaskReminder::OneDay->value` as a column default, and that
 * migration replays on every `migrate:fresh`. Deleting this file breaks the
 * migration run. Inline the literal there first if you want it gone.
 */
enum TaskReminder: string
{
    case SameDay  = 'same_day';
    case OneDay   = '1_day';
    case TwoDays  = '2_days';
    case Disabled = 'disabled';

    public function label(): string
    {
        return match($this) {
            self::SameDay  => 'في نفس اليوم',
            self::OneDay   => 'قبل يوم',
            self::TwoDays  => 'قبل يومين',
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
