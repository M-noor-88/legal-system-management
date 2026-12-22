<?php

namespace App\Domain\Hearings\Services;

use App\Domain\Tasks\Services\TaskService;
use App\Enums\HearingStatus;
use App\Events\Hearings\HearingRescheduled;
use App\Events\Hearings\HearingScheduled;
use App\Models\Hearing;
use App\Models\HearingMinutes;
use App\Models\LegalCase;
use App\Models\User;
use App\Support\Concurrency\Locks;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class HearingService
{
    /** A hearing scheduled from the minutes is reminded the day before. */
    public const NEXT_REMINDER_DAYS = 1;

    /** The next-action task falls due this long before the next sitting… */
    public const TASK_LEAD_DAYS = 2;

    /** …or this long after today when no next sitting is known. */
    public const TASK_FALLBACK_DAYS = 7;

    public function __construct(private TaskService $tasks) {}

    public function schedule(LegalCase $case, array $data): Hearing
    {
        $hearing = $case->hearings()->create(array_merge($data, [
            'status' => HearingStatus::Scheduled->value,
        ]));

        event(new HearingScheduled($hearing));

        return $hearing;
    }

    /**
     * Save an edit. When the sitting moves, or its reminder lead time changes,
     * the reminder is due again (DATA-17): the stamp is cleared here, in the
     * same write, rather than left to a queued listener that may run after the
     * next sweep — and the reminder job is re-dispatched for the new instant.
     */
    public function update(Hearing $hearing, array $data): Hearing
    {
        // A cancelled sitting is read-only; a held one keeps its date — it is
        // the record of when the court sat. Its notes, division and attending
        // lawyer stay editable, because that is how the record gets corrected.
        if ($hearing->status === HearingStatus::Cancelled) {
            throw ValidationException::withMessages(['scheduled_at' => 'الجلسة ملغاة، وتبقى في السجل للقراءة فقط.']);
        }

        if ($hearing->status === HearingStatus::Completed && array_key_exists('scheduled_at', $data)
            && ! $hearing->scheduled_at->eq(\Illuminate\Support\Carbon::parse((string) $data['scheduled_at']))) {
            throw ValidationException::withMessages([
                'scheduled_at' => 'لا يتغيّر موعد جلسة منعقدة — المحضر يوثّق ما جرى في ذلك الموعد.',
            ]);
        }

        $hearing->fill($data);

        $retimed = $hearing->status === HearingStatus::Scheduled
            && ($hearing->isDirty('scheduled_at') || $hearing->isDirty('reminder_days'));

        if ($retimed) {
            $hearing->reminder_sent_at = null;
        }

        $hearing->save();

        if ($retimed) {
            event(new HearingRescheduled($hearing->fresh()));
        }

        return $hearing;
    }

    /**
     * Cancel a sitting that has not happened on record (DATA-16). A hearing
     * with minutes is the record of what took place — cancelling it would
     * rewrite history and hide the decision from the case's timeline.
     */
    public function cancel(Hearing $hearing): void
    {
        DB::transaction(function () use ($hearing): void {
            $locked = Locks::fresh($hearing);

            $refusal = match (true) {
                $locked->status === HearingStatus::Cancelled => 'الجلسة ملغاة أصلاً.',
                $locked->minutes()->exists()                => 'لا تُلغى جلسة سُجّل محضرها — المحضر سجلّ لما جرى فيها. عدّل المحضر إن كان فيه خطأ.',
                $locked->status === HearingStatus::Completed => 'لا تُلغى جلسة منعقدة.',
                default                                      => null,
            };

            if ($refusal !== null) {
                throw ValidationException::withMessages(['cancel' => $refusal]);
            }

            $locked->status->assertTransitionTo(HearingStatus::Cancelled);
            $locked->update(['status' => HearingStatus::Cancelled->value]);
            $hearing->setRawAttributes($locked->getAttributes(), true);
        });
    }

    /**
     * Record — or correct — the minutes of a sitting, and everything they
     * imply, as ONE transaction (DATA-20): the minutes, the hearing turning
     * «منعقدة», the next sitting when a postponement asks for it (LIT-01) and
     * the next-action task. A failure at any step leaves none of them behind:
     * half-recorded minutes would either hide a missing sitting from the
     * dashboard or schedule a hearing for minutes that were never saved.
     *
     * `$plan` carries the two opt-ins and what they need:
     *  - `schedule_next` + `next_at` (an instant) + `next_type`
     *  - `create_task` (the action text is the minutes' own `next_action`)
     *
     * @param  array<string, mixed>  $minutes  the minutes columns
     * @param  array<string, mixed>  $plan
     * @return array{minutes: HearingMinutes, next: Hearing|null, task: \App\Models\Task|null}
     */
    public function recordMinutes(Hearing $hearing, User $author, array $minutes, array $plan): array
    {
        return DB::transaction(function () use ($hearing, $author, $minutes, $plan): array {
            /** @var Hearing $locked */
            $locked = Hearing::query()->with('legalCase')->lockForUpdate()->findOrFail($hearing->id);

            if ($locked->status === HearingStatus::Cancelled) {
                throw ValidationException::withMessages(['result' => 'لا يُسجَّل محضر لجلسة ملغاة.']);
            }

            // Minutes record what happened — a sitting whose time has not come
            // has nothing to record yet (the status would read «منعقدة» for a
            // day still on the calendar).
            if ($locked->scheduled_at->isFuture()) {
                throw ValidationException::withMessages(['result' => 'لا يُسجَّل محضر لجلسة لم يحن موعدها بعد.']);
            }

            $record = $locked->minutes()->first();
            if ($record && ($plan['creating'] ?? false)) {
                throw ValidationException::withMessages(['result' => 'سُجّل محضر هذه الجلسة مسبقاً — افتحه للتعديل.']);
            }

            $record ??= new HearingMinutes(['hearing_id' => $locked->id]);
            $record->fill($minutes)->save();

            if ($locked->status !== HearingStatus::Completed) {
                $locked->status->assertTransitionTo(HearingStatus::Completed);
                $locked->update(['status' => HearingStatus::Completed->value]);
            }

            $next = null;
            if (($plan['schedule_next'] ?? false) && ($plan['next_at'] ?? null) instanceof CarbonImmutable) {
                $next = $this->scheduleNext($locked, $plan['next_at'], (string) ($plan['next_type'] ?: $locked->type));
            }

            $task = null;
            $action = trim((string) ($minutes['next_action'] ?? ''));
            if (($plan['create_task'] ?? false) && $action !== '') {
                $nextDay = ($plan['next_at'] ?? null) instanceof CarbonImmutable ? $plan['next_at']->startOfDay() : null;
                $task = $this->tasks->create([
                    'title'         => Str::limit($action, 250, '…'),
                    'description'   => mb_strlen($action) > 250 ? $action : null,
                    'case_id'       => $locked->case_id,
                    'assigned_to'   => $locked->lawyer_id,
                    'created_by'    => $author->id,
                    'priority'      => 'medium',
                    'due_date'      => self::taskDue($nextDay)->toDateString(),
                    'reminder_days' => 1,
                ]);
            }

            $hearing->setRawAttributes($locked->getAttributes(), true);

            return ['minutes' => $record, 'next' => $next, 'task' => $task];
        });
    }

    /**
     * The next-action task's due date: two days before the next sitting — never
     * before today, or it would be born overdue — and a week from today when no
     * next sitting is known.
     */
    public static function taskDue(?CarbonImmutable $nextDay): CarbonImmutable
    {
        $today = CarbonImmutable::today();

        if ($nextDay === null) {
            return $today->addDays(self::TASK_FALLBACK_DAYS);
        }

        $due = $nextDay->subDays(self::TASK_LEAD_DAYS);

        return $due->lt($today) ? $today : $due;
    }

    /**
     * The sitting a postponement points at, at the same court, division and
     * lawyer. Idempotent: correcting the minutes and saving again must not
     * plant a second hearing on the same day.
     */
    private function scheduleNext(Hearing $held, CarbonImmutable $at, string $type): ?Hearing
    {
        $case = $held->legalCase;

        if (! $case || ! $case->isOpen()) {
            return null;
        }

        $exists = Hearing::query()
            ->where('case_id', $case->id)
            ->where('status', '!=', HearingStatus::Cancelled->value)
            ->whereBetween('scheduled_at', [$at->startOfDay(), $at->endOfDay()])
            ->exists();

        if ($exists) {
            return null;
        }

        return $this->schedule($case, [
            'lawyer_id'      => $held->lawyer_id,
            'court_id'       => $held->court_id,
            'court_division' => $held->court_division,
            'type'           => $type,
            'scheduled_at'   => $at,
            'reminder_days'  => self::NEXT_REMINDER_DAYS,
        ]);
    }
}
