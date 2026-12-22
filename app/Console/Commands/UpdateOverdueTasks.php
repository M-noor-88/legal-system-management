<?php

namespace App\Console\Commands;

use App\Enums\TaskStatus;
use App\Models\Task;
use Illuminate\Console\Command;

class UpdateOverdueTasks extends Command
{
    protected $signature   = 'tasks:update-overdue';
    protected $description = 'Mark tasks past their due date as overdue';

    public function handle(): int
    {
        $today = today()->toDateString();

        $count = Task::where('due_date', '<', $today)
            ->whereNotIn('status', [TaskStatus::Completed->value, TaskStatus::Overdue->value])
            ->update(['status' => TaskStatus::Overdue->value]);

        // The other half of the derivation: «متأخرة» whose date has been moved
        // to today or later (by any path that bypassed TaskService::update())
        // is not late any more. No "was started" marker exists, so it is `new`.
        $cleared = Task::where('status', TaskStatus::Overdue->value)
            ->where('due_date', '>=', $today)
            ->update(['status' => TaskStatus::New->value]);

        $this->info("Marked {$count} task(s) as overdue.");

        if ($cleared > 0) {
            $this->info("Cleared overdue on {$cleared} task(s) no longer past due.");
        }

        return self::SUCCESS;
    }
}
