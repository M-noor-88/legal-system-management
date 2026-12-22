<?php

namespace App\Jobs;

use App\Enums\TaskStatus;
use App\Models\Task;
use App\Notifications\TaskDueReminderNotification;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;

/**
 * Sends a due-date reminder to the task's assignee. Window-gated to the
 * `reminder_days` lead time and idempotent — never fires prematurely and never
 * twice for the same task. The daily `reminders:tasks` command is the
 * dependable trigger.
 */
class SendTaskReminderJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries   = 3;
    public int $backoff = 60;

    public function __construct(public readonly Task $task) {}

    public function handle(): void
    {
        $task = Task::with(['assignee', 'case:id,status'])->find($this->task->getKey());

        // A switched-off account is never notified; it cannot act on the task.
        if (! $task || ! $task->assignee || ! $task->assignee->is_active) {
            return;
        }

        // A closed case accepts no further work — nothing to remind about.
        if ($task->case_id !== null && $task->case && ! $task->case->isOpen()) {
            return;
        }

        // Idempotency — never remind twice for the same task.
        if ($task->reminder_sent_at !== null) {
            return;
        }

        // Only live, un-completed tasks with a due date get reminders.
        if ($task->status === TaskStatus::Completed || ! $task->due_date) {
            return;
        }

        $due = $task->due_date->copy()->startOfDay();

        // Past due — that's the overdue flow's job, not the reminder's.
        if ($due->lt(now()->startOfDay())) {
            return;
        }

        // Window gate — don't send earlier than `reminder_days` before the due date.
        $windowStart = $due->copy()->subDays(max(0, (int) $task->reminder_days));
        if (now()->lt($windowStart)) {
            return;
        }

        $task->assignee->notify(new TaskDueReminderNotification($task));

        $task->forceFill(['reminder_sent_at' => now()])->save();
    }
}
