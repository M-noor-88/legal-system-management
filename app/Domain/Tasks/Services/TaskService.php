<?php

namespace App\Domain\Tasks\Services;

use App\Enums\TaskStatus;
use App\Models\LegalCase;
use App\Models\LegalRequest;
use App\Models\Task;
use App\Support\Concurrency\Locks;
use App\Support\Integrity\Ownership;
use Illuminate\Support\Facades\DB;

class TaskService
{
    public const CLOSED_CASE_CREATE = 'القضية مغلقة ولا تقبل مهام جديدة.';
    public const CLOSED_CASE_EDIT   = 'القضية مغلقة — يمكن إنجاز المهمة فقط، لا تعديلها.';

    /**
     * Open a task. A closed case accepts no new work (assertOpen), and a task
     * that carries both a case and an advisory request must have them belong
     * to the same client — the second guard behind the form's validation, for
     * every other caller (hearing minutes, a job, a seeder).
     */
    public function create(array $data): Task
    {
        return DB::transaction(function () use ($data): Task {
            $case = $this->linkedCase($data['case_id'] ?? null);
            $case?->assertOpen(self::CLOSED_CASE_CREATE);

            $this->assertSameClient($case, $data['legal_request_id'] ?? null);

            $task = new Task(array_merge($data, ['status' => TaskStatus::New->value]));
            $this->deriveOverdue($task);
            $task->save();

            return $task;
        });
    }

    /**
     * Save an edit.
     *
     * - A task on a closed case is read-only except for completion (422).
     * - Moving it to another case requires that case to be open.
     * - A new due date or lead time re-arms the reminder (mirrors hearings).
     * - `overdue` follows the date both ways: moved to today or later it
     *   returns to `new` (the table keeps no "was started" marker, so `new` is
     *   the only honest answer); moved into the past an open task becomes
     *   `overdue` at once instead of waiting for the nightly sweep.
     */
    public function update(Task $task, array $data): Task
    {
        return DB::transaction(function () use ($task, $data): Task {
            $locked = Locks::fresh($task);

            $locked->case?->assertOpen(self::CLOSED_CASE_EDIT);

            $locked->fill($data);

            if ($locked->isDirty('case_id')) {
                $this->linkedCase($locked->case_id)?->assertOpen(self::CLOSED_CASE_CREATE);
            }

            if ($locked->isDirty('case_id') || $locked->isDirty('legal_request_id')) {
                $this->assertSameClient($this->linkedCase($locked->case_id), $locked->legal_request_id);
            }

            if ($locked->isDirty('due_date') || $locked->isDirty('reminder_days')) {
                $locked->reminder_sent_at = null;
            }

            $this->deriveOverdue($locked);
            $locked->save();

            $task->setRawAttributes($locked->getAttributes(), true);
            $task->unsetRelation('case');

            return $task;
        });
    }

    /**
     * Move a task into `in_progress` — from `new`, or from `overdue` (work on a
     * late task does begin). The nightly sweep re-flags an in-progress task
     * that is still past its date, which is the existing meaning of «متأخرة»:
     * late, whatever stage the work has reached.
     */
    public function start(Task $task): void
    {
        $this->move($task, TaskStatus::InProgress, function (Task $locked): void {
            $locked->case?->assertOpen(self::CLOSED_CASE_EDIT);
        });
    }

    /** Completion is the one change a closed case still accepts. Final. */
    public function complete(Task $task): void
    {
        $this->move($task, TaskStatus::Completed);
    }

    private function move(Task $task, TaskStatus $to, ?callable $guard = null): void
    {
        DB::transaction(function () use ($task, $to, $guard): void {
            $locked = Locks::fresh($task);

            $locked->status->assertTransitionTo($to, $to === TaskStatus::Completed && $locked->status === TaskStatus::Completed
                ? 'المهمة منجزة مسبقاً.'
                : null);

            if ($guard) {
                $guard($locked);
            }

            $locked->update(['status' => $to->value]);

            $task->setRawAttributes($locked->getAttributes(), true);
        });
    }

    /** Overdue is derived from the date — applied in memory, saved by the caller. */
    private function deriveOverdue(Task $task): void
    {
        if ($task->status === TaskStatus::Completed || $task->due_date === null) {
            return;
        }

        $past = $task->due_date->lt(today());

        if ($task->status === TaskStatus::Overdue && ! $past) {
            $task->status = TaskStatus::New;
        } elseif ($past && $task->status !== TaskStatus::Overdue) {
            $task->status = TaskStatus::Overdue;
        }
    }

    private function linkedCase(?string $caseId): ?LegalCase
    {
        return $caseId ? LegalCase::query()->find($caseId) : null;
    }

    private function assertSameClient(?LegalCase $case, ?string $requestId): void
    {
        if ($case === null || ! $requestId) {
            return;
        }

        Ownership::assertSameClient($case->client_id, [
            'legal_request_id' => LegalRequest::query()->find($requestId),
        ]);
    }
}
