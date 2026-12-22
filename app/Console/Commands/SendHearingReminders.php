<?php

namespace App\Console\Commands;

use App\Enums\CaseStatus;
use App\Enums\HearingStatus;
use App\Jobs\SendHearingReminderJob;
use App\Models\Hearing;
use Illuminate\Console\Command;

class SendHearingReminders extends Command
{
    protected $signature   = 'reminders:hearings';
    protected $description = 'Dispatch reminder jobs for every scheduled hearing whose reminder window has arrived and that has not been reminded yet';

    /**
     * The fallback behind the delayed job ScheduleHearingReminder queues: any
     * sitting still ahead, on an open case, whose window
     * (`scheduled_at::date - reminder_days`) has opened, and that carries no
     * stamp. Not just «tomorrow» — a sitting reminded a week ahead whose job
     * was lost would otherwise wait until the day before. The job re-checks
     * everything and stamps `reminder_sent_at`, so a second dispatch is a no-op.
     */
    public function handle(): int
    {
        $hearings = Hearing::query()
            ->where('status', HearingStatus::Scheduled->value)
            ->whereNull('reminder_sent_at')
            ->where('scheduled_at', '>', now())
            ->whereRaw('(scheduled_at::date - GREATEST(reminder_days, 0)) <= ?::date', [today()->toDateString()])
            ->whereHas('legalCase', fn ($q) => $q->whereNotIn('status', [CaseStatus::Closed->value, CaseStatus::Completed->value]))
            ->get();

        foreach ($hearings as $hearing) {
            SendHearingReminderJob::dispatch($hearing);
        }

        $this->info("Dispatched reminders for {$hearings->count()} hearing(s).");

        return self::SUCCESS;
    }
}
