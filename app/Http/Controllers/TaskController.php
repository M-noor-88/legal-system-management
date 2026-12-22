<?php

namespace App\Http\Controllers;

use App\Support\Http\ListFilters;
use App\Domain\Tasks\Services\TaskService;
use App\Enums\TaskPriority;
use App\Enums\TaskStatus;
use App\Models\LegalCase;
use App\Models\LegalRequest;
use App\Models\Task;
use App\Models\User;
use App\Support\Features;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class TaskController extends Controller
{
    /** Sort keys the index toolbar may ask for. Anything else falls back to due_date. */
    private const SORTS = ['due_date', 'created_at', 'priority', 'title', 'status'];

    /** Page sizes offered by the pager. */
    private const PER_PAGE = [15, 25, 50];

    /** Case statuses that may be linked to a new task. */
    private const OPEN_CASE_STATUSES = ['active', 'new'];

    /** Advisory request statuses that may be linked to a new task (D-14). */
    private const OPEN_REQUEST_STATUSES = ['new', 'in_progress', 'under_review', 'pending_client'];

    public function __construct(private TaskService $taskService) {}

    public function index(Request $request): Response
    {
        $this->authorize('viewAny', Task::class);

        $user    = $request->user();
        $filters = $this->readFilters($request);

        $tasks = $this->ordered($this->scoped($user, $filters), $filters)
            ->with([
                'assignee:id,name',
                'creator:id,name',
                'case:id,case_number,subject,status,lawyer_id',
            ])
            // D-14 — the "reference" column shows the case OR the advisory
            // request. One extra eager load; the index budget was raised
            // from 12 to 13 for it deliberately — and it is spent only where
            // the office bought the module, which also stops the column from
            // linking to a request nobody can open.
            ->when(Features::enabled('advisory'), fn (Builder $q) => $q
                ->with('legalRequest:id,request_number,subject'))
            ->paginate($filters['per_page'])
            ->withQueryString()
            ->through(fn (Task $task) => $task->setAttribute('can', $this->actions($user, $task)));

        // The assignee filter is meaningless for a user whose scope is 'own' —
        // every row they can see is already theirs. Withhold the options rather
        // than render a control that can only ever narrow to nothing.
        $seesOthers = $user->permissionScope('tasks.view') !== 'own';

        return Inertia::render('Tasks/Index', [
            'tasks'          => $tasks,
            'filters'        => $filters,
            'users'          => $seesOthers ? User::select('id', 'name')->orderBy('name')->get() : [],
            'statuses'       => TaskStatus::options(),
            'statusCounts'   => $this->statusCounts($user, $filters),
            'stats'          => $this->stats($user),
            'perPageOptions' => self::PER_PAGE,
            'canCreate'      => $user->can('create', Task::class),
        ]);
    }

    public function create(Request $request): Response
    {
        $this->authorize('create', Task::class);

        $cases         = $this->selectableCases($request->user());
        $legalRequests = $this->selectableRequests($request->user());

        // Optional deep-link prefill from a case page (?case_id=...) or an
        // advisory request page (?legal_request_id=...). Pre-selects the
        // relation — still editable. Honoured only when it is selectable.
        $prefillCaseId = '';
        if (($caseId = $request->query('case_id')) && $cases->contains('id', $caseId)) {
            $prefillCaseId = (string) $caseId;
        }

        $prefillRequestId = '';
        if (($requestId = $request->query('legal_request_id')) && $legalRequests->contains('id', $requestId)) {
            $prefillRequestId = (string) $requestId;
        }

        // «مهمة تحضير» from a hearing sheet arrives with the day before the
        // sitting. A calendar day only — checkdate(), so 2026-02-31 does not
        // roll into March — and never in the past, where it would be born late.
        $prefillDue = '';
        $due = $request->query('due_date');
        if (is_string($due) && preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $due, $m) === 1
            && checkdate((int) $m[2], (int) $m[3], (int) $m[1]) && $due >= today()->toDateString()) {
            $prefillDue = $due;
        }

        return Inertia::render('Tasks/Create', [
            'cases'         => $cases,
            'legalRequests' => $legalRequests,
            'users'         => $this->assignableUsers(),
            'prefill'       => [
                'case_id'          => $prefillCaseId,
                'legal_request_id' => $prefillRequestId,
                'due_date'         => $prefillDue,
            ],
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $this->authorize('create', Task::class);

        $data = $request->validate($this->rules($request->user()));

        $data['created_by'] = $request->user()->id;

        $task = $this->taskService->create($data);

        return redirect()->route('tasks.show', $task)
            ->with('success', "تم إنشاء المهمة «{$task->title}»");
    }

    public function show(Request $request, Task $task): Response
    {
        $this->authorize('view', $task);

        $task->load(array_merge([
            'assignee:id,name',
            'creator:id,name',
            'case:id,case_number,subject,status,lawyer_id',
        ], Features::enabled('advisory') ? ['legalRequest:id,request_number,subject,status'] : []));
        $can = $this->actions($request->user(), $task);

        return Inertia::render('Tasks/Show', [
            'task'        => $task,
            'canUpdate'   => $can['update'],
            'canStart'    => $can['start'],
            'canComplete' => $can['complete'],
            'canDelete'   => $can['delete'],
        ]);
    }

    public function edit(Request $request, Task $task): Response
    {
        $user = $request->user();

        $this->authorize('update', $task);

        return Inertia::render('Tasks/Edit', [
            'task' => $task->load(array_merge(
                ['case:id,case_number,subject,status,lawyer_id'],
                Features::enabled('advisory') ? ['legalRequest:id,request_number,subject,status'] : [],
            )),
            // Keep the currently-linked case/request selectable even after it
            // closes, otherwise saving any edit would silently detach it.
            'cases'         => $this->selectableCases($user, $task->case_id),
            'legalRequests' => $this->selectableRequests($user, $task->legal_request_id),
            // The current assignee stays listed even if they no longer qualify,
            // so saving an unrelated change never silently reassigns the task.
            'users'         => $this->assignableUsers($task->assigned_to),
        ]);
    }

    public function update(Request $request, Task $task): RedirectResponse
    {
        $this->authorize('update', $task);

        $this->taskService->update($task, $request->validate($this->rules($request->user(), $task)));

        return redirect()->route('tasks.show', $task)
            ->with('success', "تم تحديث المهمة «{$task->title}»");
    }

    public function start(Request $request, Task $task): RedirectResponse
    {
        $this->authorize('start', $task);

        // Refusals (wrong state, closed case) are 422s from the service, which
        // bootstrap/app.php turns into a flash for an Inertia visit.
        $this->taskService->start($task);

        return back()->with('success', "بدأ تنفيذ المهمة «{$task->title}»");
    }

    public function complete(Request $request, Task $task): RedirectResponse
    {
        $this->authorize('complete', $task);

        $this->taskService->complete($task);

        // Back where the click came from — the task, the tasks list, or the
        // case file's tasks tab — like `start()`.
        return back()->with('success', "تم إنجاز المهمة «{$task->title}»");
    }

    public function destroy(Request $request, Task $task): RedirectResponse
    {
        $this->authorize('delete', $task);

        $title = $task->title;
        $task->delete();

        return redirect()->route('tasks.index')
            ->with('success', "تم حذف المهمة «{$title}»");
    }

    /* ── Internals ─────────────────────────────────────────────────────── */

    /**
     * The form's rules. Every linked id must be one the user may see — the form
     * lists only those, and `exists:` alone would accept any row in the table.
     * On an edit the task's CURRENT case/request/assignee is accepted as is, so
     * re-saving an unrelated change never fails on a link the editor did not
     * make. The closed-case and same-client guards live in TaskService.
     *
     * @return array<string, mixed>
     */
    private function rules(User $user, ?Task $task = null): array
    {
        $keep = fn (string $field, mixed $value): bool => $task !== null && $value === $task->getAttribute($field);

        return [
            'title'            => ['required', 'string', 'max:255'],
            'case_id'          => ['bail', 'nullable', 'uuid', function (string $attribute, mixed $value, \Closure $fail) use ($user, $keep): void {
                if ($keep('case_id', $value)) {
                    return;
                }
                $case = LegalCase::query()->visibleTo($user)->whereKey($value)->first(['id', 'status']);
                if (! $case) {
                    $fail('حقل :attribute غير موجود أو غير متاح لك.');
                } elseif (! $case->isOpen()) {
                    $fail(TaskService::CLOSED_CASE_CREATE);
                }
            }],
            // D-14 — independent of case_id, not exclusive with it. Absent where
            // the office did not buy the advisory module: the rule is the only
            // thing that lets the key through validate(), so dropping it also
            // drops the value, and no `legal_requests` probe is made for a form
            // that never rendered the field.
            ...(Features::enabled('advisory')
                ? ['legal_request_id' => ['bail', 'nullable', 'uuid', function (string $attribute, mixed $value, \Closure $fail) use ($user, $keep): void {
                    if (! $keep('legal_request_id', $value) && ! LegalRequest::query()->visibleTo($user)->whereKey($value)->exists()) {
                        $fail('حقل :attribute غير موجود أو غير متاح لك.');
                    }
                }]]
                : []),
            // An assignee must be an active account that can see tasks at all —
            // otherwise the work lands with somebody who can never open it.
            'assigned_to'      => ['bail', 'required', 'uuid', function (string $attribute, mixed $value, \Closure $fail) use ($keep): void {
                if (! $keep('assigned_to', $value) && ! User::query()->withPermission('tasks.view', includeSuper: true)->whereKey($value)->exists()) {
                    $fail('حقل :attribute يجب أن يكون مستخدماً نشطاً يملك صلاحية عرض المهام.');
                }
            }],
            'priority'      => ['required', Rule::exists('lookups', 'key')->where('group', 'task_priority')],
            'due_date'      => ['required', 'date'],
            'reminder_days' => ['required', 'integer', 'min:0', 'max:30'],
            'description'   => ['nullable', 'string'],
        ];
    }

    /**
     * What the user may do with a task row, state gates included, so the UI
     * never offers a move the service would refuse. A task on a closed case
     * may still be completed — nothing else.
     *
     * @return array{update: bool, start: bool, complete: bool, delete: bool}
     */
    private function actions(User $user, Task $task): array
    {
        $caseOpen = $task->case_id === null || ($task->case?->isOpen() ?? true);

        return [
            'update'   => $caseOpen && $user->can('update', $task),
            'start'    => $caseOpen && $task->status->canTransitionTo(TaskStatus::InProgress) && $user->can('start', $task),
            'complete' => $task->status->canTransitionTo(TaskStatus::Completed) && $user->can('complete', $task),
            'delete'   => $user->can('delete', $task),
        ];
    }

    /**
     * Who may be given a task: active accounts holding `tasks.view` (the super
     * role included — it holds everything), plus `$keepId` on the edit form.
     */
    private function assignableUsers(?string $keepId = null): Collection
    {
        return User::query()
            ->where(fn (Builder $q) => $q
                ->whereIn('users.id', User::query()->withPermission('tasks.view', includeSuper: true)->select('users.id'))
                ->when($keepId, fn (Builder $k, string $id) => $k->orWhere('users.id', $id)))
            ->select('id', 'name')
            ->orderBy('name')
            ->get();
    }

    /**
     * Cases offered by the task form: the open ones the user may see, plus
     * `$keepId` (the case a task is already attached to) even when it has
     * since been closed or left the user's view.
     */
    private function selectableCases(User $user, ?string $keepId = null): Collection
    {
        return LegalCase::query()
            ->where(fn (Builder $q) => $q
                ->where(fn (Builder $open) => $open
                    ->whereIn('status', self::OPEN_CASE_STATUSES)
                    ->whereIn('id', LegalCase::query()->visibleTo($user)->select('legal_cases.id')))
                ->when($keepId, fn (Builder $inner, string $id) => $inner->orWhere('id', $id)))
            ->select('id', 'case_number', 'subject', 'status')
            ->orderBy('case_number')
            ->get();
    }

    /**
     * Advisory requests offered by the task form (D-14): the open ones, plus
     * `$keepId` (the request a task is already attached to) even after it was
     * completed, cancelled or converted.
     */
    private function selectableRequests(User $user, ?string $keepId = null): Collection
    {
        // The single choke point for both the create and the edit form: with the
        // module off there is nothing to offer, and an empty list also makes the
        // `?legal_request_id=` prefill above fall through to ''.
        if (! Features::enabled('advisory')) {
            return new Collection();
        }

        return LegalRequest::query()
            ->where(fn (Builder $q) => $q
                ->where(fn (Builder $open) => $open
                    ->whereIn('status', self::OPEN_REQUEST_STATUSES)
                    ->whereIn('id', LegalRequest::query()->visibleTo($user)->select('legal_requests.id')))
                ->when($keepId, fn (Builder $inner, string $id) => $inner->orWhere('id', $id)))
            ->select('id', 'request_number', 'subject', 'status')
            ->orderByDesc('request_number')
            ->get();
    }

    /**
     * The index screen state, normalised and clamped. Everything here round-trips
     * through the URL, so a pasted link reproduces the screen exactly.
     *
     * @return array<string, mixed>
     */
    private function readFilters(Request $request): array
    {
        $perPage = (int) $request->query('per_page', 25);

        return [
            'search'      => $this->text($request->query('search')),
            'status'      => $this->oneOf($request->query('status'), array_column(TaskStatus::cases(), 'value')),
            'priority'    => $this->text($request->query('priority')),
            // A uuid column: anything that is not one is ignored, not a 500 (DATA-09).
            'assigned_to' => ListFilters::uuid($request->query('assigned_to')),
            'due'         => $this->oneOf($request->query('due'), ['overdue', 'today', 'week']),
            'open'        => $request->query('open') === '1' ? '1' : null,
            'sort'        => $this->oneOf($request->query('sort'), self::SORTS) ?? 'due_date',
            'dir'         => $request->query('dir') === 'desc' ? 'desc' : 'asc',
            'per_page'    => in_array($perPage, self::PER_PAGE, true) ? $perPage : 25,
        ];
    }

    private function text(mixed $value): ?string
    {
        return is_string($value) && trim($value) !== '' ? trim($value) : null;
    }

    /** @param array<int, string> $allowed */
    private function oneOf(mixed $value, array $allowed): ?string
    {
        return is_string($value) && in_array($value, $allowed, true) ? $value : null;
    }

    /**
     * The filtered task query, row-scoped to the user.
     *
     * `$except` drops one filter so a facet can count itself honestly — the
     * status tabs must show what each tab *would* contain under the other
     * active filters, not what the current tab already selected.
     *
     * @param array<string, mixed> $filters
     */
    private function scoped(User $user, array $filters, ?string $except = null): Builder
    {
        $today = today()->toDateString();
        $use   = fn (string $key) => $except !== $key ? $filters[$key] : null;

        return Task::query()
            ->visibleTo($user)
            ->when($use('search'), function (Builder $q, string $term) {
                $like = '%'.str_replace(['\\', '%', '_'], ['\\\\', '\%', '\_'], $term).'%';
                $q->where(fn (Builder $w) => $w
                    ->where('tasks.title', 'ilike', $like)
                    ->orWhere('tasks.description', 'ilike', $like)
                    ->orWhereHas('case', fn (Builder $c) => $c
                        ->where('case_number', 'ilike', $like)
                        ->orWhere('subject', 'ilike', $like))
                    // D-14 — staff search by the reference they have in hand,
                    // and that is now "C-0012" *or* "LR-0087". The second half
                    // of that sentence is untrue without the module, and the
                    // subquery would scan a table this office never fills.
                    ->when(Features::enabled('advisory'), fn (Builder $a) => $a
                        ->orWhereHas('legalRequest', fn (Builder $r) => $r
                            ->where('request_number', 'ilike', $like)
                            ->orWhere('subject', 'ilike', $like))));
            })
            ->when($use('status'), fn (Builder $q, string $v) => $q->where('tasks.status', $v))
            ->when($use('priority'), fn (Builder $q, string $v) => $q->where('tasks.priority', $v))
            ->when($use('assigned_to'), fn (Builder $q, string $v) => $q->where('tasks.assigned_to', $v))
            ->when($use('open'), fn (Builder $q) => $q->where('tasks.status', '!=', TaskStatus::Completed->value))
            // A due window is a question about outstanding work, so a finished
            // task is never in one — otherwise "due today" would list things
            // that were already done this morning.
            // Plain comparisons, not whereDate(): `due_date` is already a DATE
            // column, and whereDate wraps it in a `::date` cast that stops
            // PostgreSQL using the index on it.
            ->when($use('due'), fn (Builder $q, string $v) => match ($v) {
                'overdue' => $q->where('tasks.due_date', '<', $today)
                    ->where('tasks.status', '!=', TaskStatus::Completed->value),
                'today'   => $q->where('tasks.due_date', '=', $today)
                    ->where('tasks.status', '!=', TaskStatus::Completed->value),
                'week'    => $q->whereBetween('tasks.due_date', [$today, today()->addDays(7)->toDateString()])
                    ->where('tasks.status', '!=', TaskStatus::Completed->value),
            });
    }

    /** @param array<string, mixed> $filters */
    private function ordered(Builder $query, array $filters): Builder
    {
        $sort = $filters['sort'];
        $dir  = $filters['dir'];

        if ($sort === 'priority') {
            // Priority is admin-managed master data (lookups.task_priority), so
            // "high before low" is the admin's own ordering, not alphabetical.
            $query->select('tasks.*')
                ->leftJoin('lookups', fn ($join) => $join
                    ->on('lookups.key', '=', 'tasks.priority')
                    ->where('lookups.group', '=', 'task_priority'))
                ->orderBy('lookups.sort_order', $dir);
        } else {
            $query->orderBy('tasks.'.$sort, $dir);
        }

        if ($sort !== 'due_date') {
            $query->orderBy('tasks.due_date');
        }

        // Stable tiebreaker — without it, equal keys can repeat or skip rows
        // across pages.
        return $query->orderBy('tasks.id');
    }

    /**
     * Tab counts, honest under the other active filters.
     *
     * @param array<string, mixed> $filters
     * @return array<string, int>
     */
    private function statusCounts(User $user, array $filters): array
    {
        $rows = $this->scoped($user, $filters, 'status')
            ->selectRaw('tasks.status as status, count(*) as aggregate')
            ->groupBy('tasks.status')
            ->pluck('aggregate', 'status');

        $counts = ['all' => (int) $rows->sum()];

        foreach (TaskStatus::cases() as $case) {
            $counts[$case->value] = (int) ($rows[$case->value] ?? 0);
        }

        return $counts;
    }

    /**
     * Page-level totals — deliberately *not* filter-scoped. They answer "what is
     * the state of my workload", which is a different question from "what did I
     * just filter to". Each one is clickable in the UI and applies its filter.
     *
     * Overdue/due-today are derived from the date rather than read from
     * `status`, so they stay correct between runs of `tasks:update-overdue`.
     *
     * @return array<string, int>
     */
    private function stats(User $user): array
    {
        $today = today()->toDateString();
        $done  = TaskStatus::Completed->value;
        $high  = TaskPriority::High->value;

        // One pass with conditional aggregates rather than four COUNT queries —
        // each of those was a separate scan of the same rows.
        $row = Task::query()
            ->visibleTo($user)
            ->selectRaw(
                'count(*) as total,'
                .' count(*) filter (where tasks.status <> ? and tasks.due_date < ?) as overdue,'
                .' count(*) filter (where tasks.status <> ? and tasks.due_date = ?) as due_today,'
                .' count(*) filter (where tasks.status <> ? and tasks.priority = ?) as high_open',
                [$done, $today, $done, $today, $done, $high],
            )
            ->first();

        return [
            'total'    => (int) $row->total,
            'overdue'  => (int) $row->overdue,
            'dueToday' => (int) $row->due_today,
            'highOpen' => (int) $row->high_open,
        ];
    }
}
