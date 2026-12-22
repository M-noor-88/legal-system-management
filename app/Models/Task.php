<?php

namespace App\Models;

use App\Enums\TaskStatus;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Task extends Model
{
    use HasFactory, HasUuids, Concerns\Audited, Concerns\ScopedVisibility;

    /**
     * Restrict a query to tasks the user may see. Scope 'own' = assignee OR
     * creator OR the task's case is one he handles (responsible lawyer or team
     * member). The SQL twin of TaskPolicy::view() — keep them identical.
     */
    public function scopeVisibleTo($query, User $user)
    {
        return $this->applyVisibility($query, $user, 'tasks.view',
            fn ($q) => $q->where(fn ($w) => LegalCase::orWhereCaseHandledBy(
                $w->where('tasks.assigned_to', $user->id)->orWhere('tasks.created_by', $user->id), $user, 'tasks.case_id')));
    }

    /** The task's case with a trustworthy `lawyer_id` (see LegalCase::caseOf()). */
    public function caseForAccess(): ?LegalCase
    {
        if (! $this->relationLoaded('case')) {
            return $this->case;   // null without a query when case_id is null
        }

        return LegalCase::caseOf($this->getRelation('case'), $this->case_id);
    }

    /**
     * Un-completed, un-reminded tasks whose reminder window has arrived — i.e.
     * `today` falls within [due_date − reminder_days, due_date]. Drives the
     * daily `reminders:tasks` command.
     */
    public function scopeDueForReminder($query)
    {
        return $query
            ->whereNull('reminder_sent_at')
            ->where('status', '!=', TaskStatus::Completed->value)
            // Plain comparisons, not whereDate(): `due_date` is already a DATE,
            // and the `::date` cast stops the planner using its index. "Today"
            // is the office's day (app timezone), bound once for both bounds.
            ->where('due_date', '>=', $today = now()->toDateString())
            ->whereRaw('due_date - reminder_days <= ?::date', [$today]);
    }

    protected $fillable = [
        'title', 'case_id', 'legal_request_id', 'assigned_to', 'created_by',
        'priority', 'status', 'due_date', 'reminder_days', 'reminder_sent_at', 'description',
    ];

    protected function casts(): array
    {
        return [
            // priority is DB-backed master data (lookups.task_priority).
            'status'           => TaskStatus::class,
            // `date:Y-m-d`, not `date`. A due date is a day-precision fact, but a
            // plain `date` cast serialises through toJSON() — which converts the
            // Carbon (built at Asia/Riyadh midnight) to UTC, so 2026-07-01 leaves
            // the server as "2026-06-30T21:00:00Z" and every client renders it a
            // day early. The explicit format keeps it a calendar value on the
            // wire. `resources/js/lib/dates.ts` depends on this contract.
            'due_date'         => 'date:Y-m-d',
            // reminder_sent_at is a genuine instant and stays a datetime.
            'reminder_sent_at' => 'datetime',
        ];
    }

    public function case(): BelongsTo
    {
        return $this->belongsTo(LegalCase::class, 'case_id');
    }

    /**
     * The advisory request this task serves (D-14). Independent of `case()` —
     * a task may carry both, either, or neither.
     */
    public function legalRequest(): BelongsTo
    {
        return $this->belongsTo(LegalRequest::class, 'legal_request_id');
    }

    public function assignee(): BelongsTo
    {
        return $this->belongsTo(User::class, 'assigned_to');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
