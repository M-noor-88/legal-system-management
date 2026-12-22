<?php

namespace App\Support\Integrity\Invariants\Litigation;

use App\Enums\TaskStatus;
use App\Models\Task;
use App\Support\Integrity\Invariant;
use Illuminate\Support\Collection;

/**
 * What `tasks:update-overdue` (00:05) establishes: no open task past its date
 * outside «متأخرة», and no «متأخرة» whose date has not come. The second half
 * also catches DATA-15 — a due date moved later never clears the status.
 */
final class TaskOverdueAgreesWithDueDate extends Invariant
{
    public function name(): string
    {
        return 'حالة «متأخرة» للمهام تطابق تاريخ الاستحقاق (بعد الكنس الليلي)';
    }

    public function module(): string
    {
        return 'litigation';
    }

    public function severity(): string
    {
        return self::WARNING;
    }

    public function violations(): Collection
    {
        $today = today()->toDateString();

        return collect()
            ->concat(Task::whereIn('status', [TaskStatus::New->value, TaskStatus::InProgress->value])->where('due_date', '<', $today)->get()
                ->map(fn ($t) => $this->violation($t->title, "استحقاقها {$t->due_date?->toDateString()} مضى ولم تُعلَّم متأخرة")))
            ->concat(Task::where('status', TaskStatus::Overdue->value)->where('due_date', '>=', $today)->get()
                ->map(fn ($t) => $this->violation($t->title, "«متأخرة» واستحقاقها {$t->due_date?->toDateString()} لم يأتِ")))
            ->values();
    }
}
