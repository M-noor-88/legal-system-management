<?php

namespace App\Http\Controllers;

use App\Domain\Hearings\Services\HearingService;
use App\Domain\Hearings\Services\HearingSheet;
use App\Enums\HearingStatus;
use App\Models\Hearing;
use App\Models\Task;
use Carbon\CarbonImmutable;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * `/hearings/{id}/minutes` — what happened at a sitting.
 *
 * Saving is ONE transaction (HearingService::recordMinutes, DATA-20): the
 * minutes, the hearing turning «منعقدة», and — when asked — the next sitting
 * a postponement points at (LIT-01) and a task for the next action.
 */
class HearingMinutesController extends Controller
{
    public function __construct(private HearingService $hearings) {}

    public function create(Request $request, Hearing $hearing): Response|RedirectResponse
    {
        $this->authorize('addMinutes', $hearing);

        if ($hearing->status === HearingStatus::Cancelled) {
            return redirect()->route('hearings.show', $hearing)
                ->with('error', 'لا يمكن تسجيل محضر لجلسة ملغاة');
        }

        if ($hearing->scheduled_at->isFuture()) {
            return redirect()->route('hearings.show', $hearing)
                ->with('error', 'لا يُسجَّل محضر لجلسة لم يحن موعدها بعد');
        }

        $user  = $request->user();
        $sheet = new HearingSheet($user, $hearing);
        $open  = $sheet->caseOpen();

        $props = [
            'hearing'  => fn () => $sheet->identity(),
            'previous' => fn () => $sheet->previous(),
            'next'     => fn () => $sheet->next(),
            'can'      => [
                // A postponement schedules the next sitting only for a viewer who
                // may schedule, on a case still open.
                'scheduleNext' => $open && $user->can('create', Hearing::class),
                'createTask'   => $open && $user->can('create', Task::class),
            ],
        ];

        if ($sheet->seesTasks()) {
            $props['tasks'] = fn () => $sheet->tasks();
        }

        return Inertia::render('Hearings/Minutes', $props);
    }

    public function store(Request $request, Hearing $hearing): RedirectResponse
    {
        $this->authorize('addMinutes', $hearing);

        if ($hearing->status === HearingStatus::Cancelled) {
            return redirect()->route('hearings.show', $hearing)
                ->with('error', 'لا يمكن تسجيل محضر لجلسة ملغاة');
        }

        if ($hearing->minutes()->exists()) {
            return redirect()->route('hearings.show', $hearing)
                ->with('error', 'تم تسجيل المحضر مسبقاً');
        }

        return $this->save($request, $hearing, creating: true);
    }

    public function update(Request $request, Hearing $hearing): RedirectResponse
    {
        $this->authorize('addMinutes', $hearing);

        if (! $hearing->minutes()->exists()) {
            return redirect()->route('hearings.show', $hearing);
        }

        return $this->save($request, $hearing, creating: false);
    }

    /* ── Internals ─────────────────────────────────────────────────────── */

    private function save(Request $request, Hearing $hearing, bool $creating): RedirectResponse
    {
        $user = $request->user();
        $hearing->loadMissing('legalCase:id,status,filed_at');

        // Minutes of a sitting that took place stay recordable after the case
        // closed — they document what happened. What they would SET IN MOTION
        // (a next sitting, a next-action task) needs the case still open.
        $open = $hearing->legalCase?->isOpen() ?? false;

        $postponed    = $request->input('result') === 'postponed';
        $scheduleNext = $open && $postponed && $request->boolean('schedule_next') && $user->can('create', Hearing::class);
        $createTask   = $open && $request->boolean('create_task') && $user->can('create', Task::class);

        $data = $request->validate([
            'result'            => ['required', Rule::exists('lookups', 'key')->where('group', 'hearing_result')],
            'client_attendance' => ['nullable', Rule::exists('lookups', 'key')->where('group', 'client_attendance')],
            'proceedings'       => ['required', 'string'],
            'court_decision'    => ['nullable', 'string'],
            'next_action'       => ['nullable', 'string'],
            'next_hearing_at'   => [Rule::requiredIf($postponed), 'nullable', 'date_format:Y-m-d'],
            'next_time'         => [Rule::requiredIf($scheduleNext), 'nullable', 'date_format:H:i'],
            'next_type'         => ['nullable', Rule::exists('lookups', 'key')->where('group', 'hearing_type')],
            'schedule_next'     => ['sometimes', 'boolean'],
            'create_task'       => ['sometimes', 'boolean'],
        ]);

        // The next sitting, as one instant in office time. Composed here from a
        // calendar day and a clock time — never through an ISO round trip that
        // shifts the day (DATA-01).
        $nextAt = null;
        if (! empty($data['next_hearing_at'])) {
            $nextAt = CarbonImmutable::createFromFormat('Y-m-d H:i', $data['next_hearing_at'].' '.($data['next_time'] ?? '00:00'));
        }

        if ($scheduleNext && $nextAt) {
            $this->assertSchedulable($nextAt, $hearing);
        }

        $minutes = [
            'result'            => $data['result'],
            'client_attendance' => $data['client_attendance'] ?? null,
            'proceedings'       => $data['proceedings'],
            'court_decision'    => $data['court_decision'] ?? null,
            'next_action'       => $data['next_action'] ?? null,
            // Kept only for a postponement — a held judgment has no next date.
            'next_hearing_at'   => $postponed ? $nextAt : null,
        ];

        $done = $this->hearings->recordMinutes($hearing, $user, $minutes, [
            'creating'      => $creating,
            'schedule_next' => $scheduleNext,
            'next_at'       => $postponed ? $nextAt : null,
            'next_type'     => $data['next_type'] ?? null,
            'create_task'   => $createTask,
        ]);

        $message = $creating ? 'تم تسجيل محضر الجلسة' : 'تم تحديث محضر الجلسة';
        if ($done['next']) {
            $message .= ' وجُدولت الجلسة التالية';
        }
        if ($done['task']) {
            $message .= $done['next'] ? ' ومهمة الإجراء التالي' : ' وأُنشئت مهمة الإجراء التالي';
        }

        return redirect()->route('hearings.show', $hearing)->with('success', $message);
    }

    /**
     * The next sitting obeys the same floors as any scheduled one: not in the
     * past, after the case was filed, and — being NEXT — after this sitting.
     */
    private function assertSchedulable(CarbonImmutable $at, Hearing $hearing): void
    {
        $refusal = match (true) {
            $at->lt(CarbonImmutable::today())                => 'لا يمكن جدولة الجلسة التالية في تاريخ ماضٍ.',
            $at->lte($hearing->scheduled_at)                 => 'يجب أن تكون الجلسة التالية بعد هذه الجلسة.',
            $hearing->legalCase?->filed_at !== null && $at->lte($hearing->legalCase->filed_at)
                                                             => 'يجب أن تكون الجلسة التالية بعد تاريخ قيد القضية.',
            default                                          => null,
        };

        if ($refusal !== null) {
            throw \Illuminate\Validation\ValidationException::withMessages(['next_hearing_at' => $refusal]);
        }
    }
}
