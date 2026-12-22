<?php

namespace App\Console\Commands;

use App\Enums\CaseStatus;
use App\Jobs\SendTaskReminderJob;
use App\Models\Task;
use Illuminate\Console\Command;

class SendTaskReminders extends Command
{
    protected $signature   = 'reminders:tasks';
    protected $description  = 'Dispatch reminder jobs for tasks whose reminder window has arrived and were not reminded yet';

    public function handle(): int
    {
        // The job re-checks all of this on the row it loads; filtering here too
        // keeps the queue free of jobs that would only return early.
        $tasks = Task::dueForReminder()
            ->whereHas('assignee', fn ($q) => $q->where('is_active', true))
            ->where(fn ($q) => $q
                ->whereNull('case_id')
                ->orWhereHas('case', fn ($c) => $c->whereNotIn('status', [CaseStatus::Closed->value, CaseStatus::Completed->value])))
            ->get();

        foreach ($tasks as $task) {
            SendTaskReminderJob::dispatch($task);
        }

        $this->info("Dispatched reminders for {$tasks->count()} task(s).");

        return self::SUCCESS;
    }
}
