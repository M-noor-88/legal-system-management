<?php

namespace App\Http\Controllers;

use App\Domain\Hearings\Services\HearingFormOptions;
use App\Domain\Hearings\Services\HearingSchedule;
use App\Domain\Hearings\Services\HearingService;
use App\Domain\Hearings\Services\HearingSheet;
use App\Enums\HearingStatus;
use App\Models\Hearing;
use App\Models\LegalCase;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class HearingController extends Controller
{
    public function __construct(private HearingService $hearingService) {}

    public function index(Request $request): Response
    {
        return $this->schedule($request, 'list');
    }

    /**
     * `/hearings/calendar` keeps its name — the dashboard's «التقويم الكامل»
     * and older links point at it — and opens the same page on the month.
     */
    public function calendar(Request $request): Response
    {
        return $this->schedule($request, 'month');
    }

    public function create(Request $request): Response
    {
        $this->authorize('create', Hearing::class);

        $options = new HearingFormOptions($request->user());

        // Memoised: the prefill reads the same list the picker shows, and the
        // `dayLoad` partial reload evaluates neither.
        $cases = null;
        $list  = function () use (&$cases, $options): array {
            return $cases ??= $options->cases();
        };

        return Inertia::render('Hearings/Create', [
            'cases'   => $list,
            'courts'  => fn () => $options->courts(),
            'lawyers' => fn () => $options->lawyers(),
            // `?case_id=` from a case file chooses the case and its lawyer —
            // honoured only when it is one the viewer may schedule on, and the
            // lawyer only while they may still attend a sitting.
            'prefill' => function () use ($request, $list, $options): array {
                $id   = $request->query('case_id');
                $case = is_string($id) ? collect($list())->firstWhere('id', $id) : null;

                return [
                    'case_id'   => $case['id'] ?? '',
                    'lawyer_id' => $case && in_array($case['lawyer_id'], $options->eligibleLawyerIds(), true) ? $case['lawyer_id'] : '',
                ];
            },
            'dayLoad' => Inertia::optional(fn () => $options->dayLoad($request->query('date'), $request->query('lawyer_id'))),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $this->authorize('create', Hearing::class);

        $user = $request->user();

        // Resolved BEFORE validation, because the date rule is judged against
        // this case's own filing date — the case is the authority for when its
        // proceedings could have started, so the floor is read rather than typed.
        $case = $this->resolveCase($user, $request->input('case_id'));

        $data = $request->validate([
            'case_id'        => ['required', 'uuid', function (string $attribute, mixed $value, \Closure $fail) use ($case): void {
                // SEC-12: only a case within the viewer's own reach — the picker
                // lists nothing else, and a hand-made request is held to the same.
                if ($case === null) {
                    $fail('اختر قضية من القضايا المتاحة لك.');
                }
            }],
            'lawyer_id'      => ['required', 'uuid', Rule::in((new HearingFormOptions($user))->eligibleLawyerIds())],
            'court_id'       => ['required', 'integer', 'exists:courts,id'],
            'court_division' => ['nullable', 'string', 'max:100'],
            'type'           => ['required', Rule::exists('lookups', 'key')->where('group', 'hearing_type')],
            'scheduled_at'   => ['bail', 'required', 'date', $this->scheduledAtRule($case, null)],
            'reminder_days'  => ['required', 'integer', 'min:0', 'max:30'],
            'notes'          => ['nullable', 'string'],
        ]);

        /** @var LegalCase $case */

        // A closed case accepts no new hearings — the deep link and a hand-made
        // request bypass the picker, which lists only open cases.
        if (! $case->isOpen()) {
            throw ValidationException::withMessages([
                'case_id' => 'لا يمكن جدولة جلسة على قضية مغلقة.',
            ]);
        }

        $hearing = $this->hearingService->schedule($case, $data);

        return redirect()->route('hearings.show', $hearing)
            ->with('success', 'تم جدولة الجلسة بنجاح');
    }

    public function show(Request $request, Hearing $hearing): Response
    {
        $this->authorize('view', $hearing);

        $sheet = new HearingSheet($request->user(), $hearing);

        // Closures, memoised inside HearingSheet: the series feeds the list, the
        // previous sitting and the next one from a single load.
        $props = [
            'hearing'  => fn () => $sheet->identity(),
            'can'      => fn () => $sheet->abilities(),
            'series'   => fn () => $sheet->series(),
            'previous' => fn () => $sheet->previous(),
            'next'     => fn () => $sheet->next(),
            'now'      => $sheet->now(),
        ];

        // A section exists only for a viewer who may see its records.
        if ($sheet->seesTasks()) {
            $props['tasks'] = fn () => $sheet->tasks();
        }
        if ($sheet->seesDocuments()) {
            $props['documents'] = fn () => $sheet->documents();
        }

        return Inertia::render('Hearings/Show', $props);
    }

    public function edit(Request $request, Hearing $hearing): Response|RedirectResponse
    {
        $this->authorize('update', $hearing);

        if ($hearing->status === HearingStatus::Cancelled) {
            return redirect()->route('hearings.show', $hearing)
                ->with('error', 'الجلسة ملغاة، وتبقى في السجل للقراءة فقط.');
        }

        if ($hearing->legalCase && ! $hearing->legalCase->isOpen()) {
            return redirect()->route('hearings.show', $hearing)
                ->with('error', 'القضية مغلقة، وتبقى جلساتها في السجل للقراءة فقط.');
        }

        $options = new HearingFormOptions($request->user());
        $hearing->loadMissing([
            'legalCase:id,case_number,subject,client_id,client_role,lawyer_id,court_id,court_division,filed_at,status',
            'legalCase.client:id,name,company_name,type',
            'legalCase.parties' => fn ($q) => $q->select(['id', 'case_id', 'name', 'role'])->orderBy('created_at')->orderBy('id'),
        ]);

        return Inertia::render('Hearings/Edit', [
            'hearing' => fn () => [
                'id'             => $hearing->id,
                'lawyer_id'      => $hearing->lawyer_id,
                'court_id'       => $hearing->court_id,
                'court_division' => $hearing->court_division,
                'type'           => $hearing->type,
                'date'           => $hearing->scheduled_at->format('Y-m-d'),
                'time'           => $hearing->scheduled_at->format('H:i'),
                'reminder_days'  => (int) $hearing->reminder_days,
                'notes'          => $hearing->notes,
                'status'         => $hearing->status->value,
            ],
            'case'    => fn () => $hearing->legalCase ? $options->caseOption($hearing->legalCase) : null,
            'courts'  => fn () => $options->courts(),
            'lawyers' => fn () => $options->lawyers($hearing->lawyer_id),
            'dayLoad' => Inertia::optional(fn () => $options->dayLoad($request->query('date'), $request->query('lawyer_id'), $hearing->id)),
        ]);
    }

    public function update(Request $request, Hearing $hearing): RedirectResponse
    {
        $this->authorize('update', $hearing);

        // A closed case is read-only — its sittings with it.
        $hearing->legalCase?->assertOpen('القضية مغلقة، وتبقى جلساتها في السجل للقراءة فقط.');

        if ($hearing->status === HearingStatus::Cancelled) {
            throw ValidationException::withMessages([
                'scheduled_at' => 'الجلسة ملغاة، وتبقى في السجل للقراءة فقط.',
            ]);
        }

        // The current attending lawyer stays acceptable, so an unrelated edit
        // never forces a reassignment (LIT-11).
        $eligible   = (new HearingFormOptions($request->user()))->eligibleLawyerIds();
        $eligible[] = $hearing->lawyer_id;

        $data = $request->validate([
            'lawyer_id'      => ['required', 'uuid', Rule::in($eligible)],
            'court_id'       => ['required', 'integer', 'exists:courts,id'],
            'court_division' => ['nullable', 'string', 'max:100'],
            'type'           => ['required', Rule::exists('lookups', 'key')->where('group', 'hearing_type')],
            'scheduled_at'   => ['bail', 'required', 'date', $this->scheduledAtRule($hearing->legalCase, $hearing)],
            'reminder_days'  => ['required', 'integer', 'min:0', 'max:30'],
            'notes'          => ['nullable', 'string'],
        ]);

        // Clears the reminder stamp when the sitting moves or its lead time
        // changes (DATA-17), and re-dispatches the reminder.
        $this->hearingService->update($hearing, $data);

        return redirect()->route('hearings.show', $hearing)
            ->with('success', 'تم تحديث بيانات الجلسة');
    }

    public function cancel(Request $request, Hearing $hearing): RedirectResponse
    {
        $this->authorize('cancel', $hearing);

        // Closing the case already cancelled its upcoming sittings; whatever is
        // left (a past sitting awaiting minutes) is not undone from a closed file.
        $hearing->legalCase?->assertOpen('القضية مغلقة، وتبقى جلساتها في السجل للقراءة فقط.');

        // Refuses a sitting with minutes, or one already cancelled (DATA-16).
        $this->hearingService->cancel($hearing);

        return redirect()->route('hearings.show', $hearing)
            ->with('success', 'تم إلغاء الجلسة');
    }

    /* ── Internals ─────────────────────────────────────────────────────────── */

    /** The schedule page — the list, the week or the month. */
    private function schedule(Request $request, string $view): Response
    {
        $this->authorize('viewAny', Hearing::class);

        $schedule = new HearingSchedule($request->user());
        $filters  = $schedule->readFilters($request, $view);

        // Closures: a filter change reloads the rows and their counters only,
        // never the summary sentence or the option lists.
        return Inertia::render('Hearings/Index', [
            'filters'        => $filters,
            'hearings'       => fn () => $filters['view'] === 'list' ? $schedule->rows($filters) : null,
            'calendar'       => fn () => $filters['view'] !== 'list' ? $schedule->calendar($filters) : null,
            'counts'         => fn () => $schedule->tabCounts($filters),
            'missed'         => fn () => $filters['view'] === 'list' && $filters['tab'] === 'upcoming' ? $schedule->missed($filters) : null,
            'summary'        => fn () => $schedule->summary(),
            'access'         => $schedule->access(),
            'now'            => $schedule->now(),
            'lawyers'        => fn () => $schedule->lawyers(),
            'cities'         => fn () => $schedule->cities(),
            'perPageOptions' => HearingSchedule::PER_PAGE,
        ]);
    }

    /**
     * ⭐ Two floors under one field, for two different reasons.
     *
     * **Not before the case was filed.** A hearing is a step inside proceedings
     * that began on `legal_cases.filed_at`, so a date before it describes
     * something that cannot have happened. The floor is READ from the case
     * rather than typed into the form — the case is the authority for its own
     * start date, and a second copy of it would be a second thing to get wrong.
     * Strictly after, matching «بعد تاريخ القيد»: filed_at is a calendar date at
     * midnight, so a hearing later the same day still passes.
     *
     * **Not in the past.** Scheduling backwards is never a real intent; it is a
     * typo, and one that plants a hearing the reminder sweep will never fire on
     * and the calendar shows behind today.
     *
     * 🔴 But the past-date floor applies ONLY when the date actually MOVES. A
     * hearing that has already been held gets edited constantly — its notes, its
     * division, the lawyer who really attended — and a blanket
     * `after_or_equal:today` would make every historical record read-only the
     * day after it happened. The rule governs a scheduling DECISION, not a
     * record of one.
     */
    private function scheduledAtRule(?LegalCase $case, ?Hearing $hearing): \Closure
    {
        return function (string $attribute, mixed $value, \Closure $fail) use ($case, $hearing): void {
            $scheduled = Carbon::parse((string) $value);

            $moved = $hearing?->scheduled_at === null || ! $hearing->scheduled_at->eq($scheduled);

            if ($moved && $scheduled->lt(today())) {
                $fail('لا يمكن جدولة جلسة في تاريخ ماضٍ — اختر اليوم أو تاريخاً بعده.');
            }

            if ($case?->filed_at !== null && $scheduled->lte($case->filed_at)) {
                $fail('يجب أن يكون موعد الجلسة بعد تاريخ قيد القضية ('.$case->filed_at->format('Y-m-d').').');
            }
        };
    }

    /**
     * The case a `case_id` names — among the cases this user may see — or null.
     *
     * The UUID shape is checked before the query, not after: PostgreSQL raises a
     * syntax error rather than returning an empty result when a non-UUID is
     * compared against a uuid column, so a malformed id would 500 here instead
     * of failing validation two lines later. And a user without `cases.view`
     * reaches no case at all: `visibleTo()` alone would filter nothing for them.
     */
    private function resolveCase(User $user, mixed $caseId): ?LegalCase
    {
        if (! is_string($caseId) || ! preg_match('/^[0-9a-f-]{36}$/i', $caseId)
            || $user->permissionScope('cases.view') === null) {
            return null;
        }

        return LegalCase::query()->visibleTo($user)->find($caseId);
    }
}
