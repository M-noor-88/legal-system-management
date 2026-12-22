<?php

namespace App\Listeners\Hearings;

use App\Events\Hearings\HearingRescheduled;
use App\Jobs\SendHearingReminderJob;
use Illuminate\Contracts\Queue\ShouldQueue;

/**
 * When a hearing is moved to a new date, clear the previous reminder flag so a
 * fresh reminder is sent for the new date, then re-schedule the reminder job.
 */
class ResetHearingReminderOnReschedule implements ShouldQueue
{
    public function handle(HearingRescheduled $event): void
    {
        $hearing = $event->hearing;

        if ($hearing->reminder_sent_at !== null) {
            $hearing->forceFill(['reminder_sent_at' => null])->save();
        }

        $remindAt = $hearing->scheduled_at?->copy()
            ->subDays(max(0, (int) $hearing->reminder_days))
            ->setTime(8, 0);

        $pending = SendHearingReminderJob::dispatch($hearing);

        if ($remindAt && $remindAt->isFuture()) {
            $pending->delay($remindAt);
        }
    }
}
