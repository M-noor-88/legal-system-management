<?php

namespace App\Listeners\Hearings;

use App\Enums\HearingStatus;
use App\Events\Hearings\HearingScheduled;
use App\Jobs\SendHearingReminderJob;
use Illuminate\Contracts\Queue\ShouldQueue;

/**
 * Schedules the reminder job for a newly-created hearing. The job is delayed
 * until `reminder_days` before the hearing (08:00); the job itself is
 * window-gated and idempotent, so it never fires prematurely and the daily
 * `reminders:hearings` command remains the dependable fallback.
 */
class ScheduleHearingReminder implements ShouldQueue
{
    public function handle(HearingScheduled $event): void
    {
        $hearing = $event->hearing;

        if ($hearing->status !== HearingStatus::Scheduled || ! $hearing->scheduled_at) {
            return;
        }

        $remindAt = $hearing->scheduled_at->copy()
            ->subDays(max(0, (int) $hearing->reminder_days))
            ->setTime(8, 0);

        $pending = SendHearingReminderJob::dispatch($hearing);

        if ($remindAt->isFuture()) {
            $pending->delay($remindAt);
        }
    }
}
