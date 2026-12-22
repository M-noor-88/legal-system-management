<?php

declare(strict_types=1);

namespace App\Domain\Cases\Services;

use App\Domain\Finance\Queries\UnpaidInvoices;
use App\Enums\CaseStatus;
use App\Enums\HearingStatus;
use App\Enums\TaskStatus;
use App\Models\CaseNote;
use App\Models\CaseParty;
use App\Models\CaseTeam;
use App\Models\Document;
use App\Models\FeeContract;
use App\Models\Hearing;
use App\Models\LegalCase;
use App\Models\Task;
use App\Models\User;
use App\Support\Features;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;
use Spatie\Activitylog\Models\Activity;

/**
 * `/cases/{id}` — one case file, computed for one user.
 *
 * The same rules as the docket: every record kind goes through its own
 * `visibleTo()`, and a section exists only for a viewer who may see its records
 * (`visibleTo()` filters nothing for a user WITHOUT the permission). Each kind
 * is fetched once and memoised, so the tabs and the summary built from them —
 * the timeline merges hearings, tasks, notes and documents client-side — cost a
 * fixed number of queries however long the case's history.
 *
 * Calendar values leave as `Y-m-d`, times as `H:i` in office time, instants
 * (a note, a log entry) as ISO strings. A document never carries `file_path`
 * (SEC-08): the download route resolves it on the server.
 */
final class CaseFile
{
    private const OTHER_CASES_SHOWN = 3;

    private const LOG_SHOWN = 50;

    private readonly bool $hearings;

    private readonly bool $tasks;

    private readonly bool $documents;

    private readonly bool $finance;

    private readonly bool $advisory;

    private readonly bool $open;

    private readonly CarbonImmutable $now;

    private readonly CarbonImmutable $today;

    /** @var array<string, mixed> */
    private array $memo = [];

    public function __construct(private readonly User $user, private readonly LegalCase $case)
    {
        $this->hearings  = $user->permissionScope('hearings.view') !== null;
        $this->tasks     = $user->permissionScope('tasks.view') !== null;
        $this->documents = $user->permissionScope('documents.view') !== null;
        $this->finance   = UnpaidInvoices::visibleTo($user);
        $this->advisory  = Features::enabled('advisory');
        $this->open      = ! in_array($case->status, CaseDocket::CLOSED, true);
        $this->now       = CarbonImmutable::now();
        $this->today     = $this->now->startOfDay();
    }

    public function seesHearings(): bool
    {
        return $this->hearings;
    }

    public function seesTasks(): bool
    {
        return $this->tasks;
    }

    public function seesDocuments(): bool
    {
        return $this->documents;
    }

    public function seesFinance(): bool
    {
        return $this->finance;
    }

    /* ── Identity ────────────────────────────────────────────────────────── */

    /** @return array<string, mixed> */
    public function identity(): array
    {
        $c = $this->case;
        $c->loadMissing(['client:id,name,company_name,type,phone,authorized_person', 'lawyer:id,name', 'court:id,name,city']);

        $client = $c->client;

        return [
            'id'          => $c->id,
            'number'      => $c->case_number,
            'subject'     => $c->subject,
            'type'        => $c->type,
            'client_role' => $c->client_role,
            'status'      => $c->status->value,
            'outcome'     => $c->outcome?->value,
            'open'        => $this->open,
            'filed'       => $c->filed_at?->format('Y-m-d'),
            'closed'      => $c->closed_at?->format('Y-m-d'),
            'closingNote' => $c->closing_note,
            'najizNumber' => $c->najiz_case_number,
            'najizUrl'    => $c->najiz_url,
            'description' => $c->description,
            'court'       => $c->court ? CaseDocket::courtName($c->court) : null,
            'division'    => $c->court_division,
            'lawyer'      => $c->lawyer ? ['id' => $c->lawyer->id, 'name' => $c->lawyer->name] : null,
            'client'      => $client ? [
                'id'                => $client->id,
                'name'              => CaseService::clientName($client),
                'type'              => $client->type,
                'phone'             => $client->phone,
                'authorized_person' => $client->type === 'company' ? $client->authorized_person : null,
                'canView'           => $this->user->can('view', $client),
            ] : null,
            'otherCases'  => $this->otherCases(),
            'origin'      => $this->origin(),
            'openedBy'    => $this->openedBy(),
        ];
    }

    /**
     * What the viewer may do from this file. A closed case is read-only: its
     * record (parties, team, calendar) no longer changes and no document is
     * deleted from it; a note, a late document (the final judgment) and the
     * client's access to a document still may. The server enforces the same
     * (LegalCase::assertOpen in each controller).
     *
     * A team member sees the file and may write notes; the edit buttons
     * (update / close / parties / team) follow the responsible lawyer only —
     * both come from CasePolicy.
     *
     * @return array<string, bool>
     */
    public function abilities(): array
    {
        $u = $this->user;
        $c = $this->case;

        return [
            'update'          => $this->open && $u->can('update', $c),
            'close'           => $this->open && $u->can('close', $c),
            'addParty'        => $this->open && $u->can('addParty', $c),
            'addNote'         => $u->can('addNote', $c),
            'manageTeam'      => $this->open && $u->can('manageTeam', $c),
            'uploadDocument'  => $this->documents && $u->can('create', Document::class),
            'toggleShare'     => $this->documents && $u->can('toggleShare', Document::class),
            'addHearing'      => $this->open && $this->hearings && $u->can('create', Hearing::class),
            'addTask'         => $this->open && $this->tasks && $u->can('create', Task::class),
            'registerReceipt' => $this->finance && $u->hasPermission('finance.invoices.registerReceipt'),
            'viewCasesList'   => $u->hasPermission('cases.viewAny'),
        ];
    }

    /**
     * Tab counts and the access map — computed from the memoised rows, so the
     * badges are honest the moment the page paints.
     *
     * @return array<string, mixed>
     */
    public function summary(): array
    {
        $tasks = $this->tasks ? $this->taskRows() : null;

        return [
            // The instant every hearing on the page is judged against, in office time.
            'now'    => $this->now->format('Y-m-d H:i'),
            'access' => [
                'hearings'  => $this->hearings,
                'tasks'     => $this->tasks,
                'documents' => $this->documents,
                'finance'   => $this->finance,
            ],
            'counts' => [
                'hearings'  => $this->hearings ? $this->hearingRows()->count() : null,
                'tasks'     => $tasks ? [
                    'open' => $tasks->filter(fn (Task $t) => $t->status !== TaskStatus::Completed)->count(),
                    'done' => $tasks->filter(fn (Task $t) => $t->status === TaskStatus::Completed)->count(),
                ] : null,
                'parties'   => $this->partyRows()->count(),
                'documents' => $this->documents ? $this->documentRows()->count() : null,
                'notes'     => $this->noteRows()->count(),
                'team'      => $this->teamRows()->count(),
            ],
        ];
    }

    /* ── The records ─────────────────────────────────────────────────────── */

    /** @return list<array<string, mixed>> newest first */
    public function hearings(): array
    {
        return $this->hearingRows()->map(function (Hearing $h) {
            $at = CarbonImmutable::parse($h->scheduled_at);
            $m  = $h->minutes;

            return [
                'id'       => $h->id,
                'date'     => $at->format('Y-m-d'),
                'time'     => $at->format('H:i'),
                'days'     => $this->days($at),
                'type'     => $h->type,
                'status'   => $h->status->value,
                'reminder' => (int) $h->reminder_days,
                'court'    => $h->court ? CaseDocket::courtName($h->court) : null,
                'division' => $h->court_division,
                'lawyer'   => $h->lawyer?->name,
                'minutes'  => $m ? [
                    'result'      => $m->result,
                    'attendance'  => $m->client_attendance,
                    'proceedings' => $m->proceedings,
                    'decision'    => $m->court_decision,
                    'nextAction'  => $m->next_action,
                ] : null,
                'can'      => [
                    'view'       => $this->user->can('view', $h),
                    'addMinutes' => $h->status === HearingStatus::Scheduled && $at->lt($this->now)
                        && $this->user->can('addMinutes', $h),
                ],
            ];
        })->values()->all();
    }

    /** @return list<array<string, mixed>> open first, by due date */
    public function tasks(): array
    {
        return $this->taskRows()->map(fn (Task $t) => [
            'id'       => $t->id,
            'title'    => $t->title,
            'status'   => $t->status->value,
            'priority' => $t->priority,
            'due'      => $t->due_date->format('Y-m-d'),
            'days'     => $this->days(CarbonImmutable::parse($t->due_date->format('Y-m-d'))),
            'reminder' => (int) $t->reminder_days,
            'assignee' => $t->assignee?->name,
            'can'      => [
                'view'     => $this->user->can('view', $t),
                'complete' => $t->status !== TaskStatus::Completed && $this->user->can('complete', $t),
            ],
        ])->values()->all();
    }

    /**
     * The parties, in the order they were added. `isClient` marks our own
     * client's row — the first party CaseService::open() writes, in the
     * client's role — which is edited here but never deleted from here.
     *
     * @return list<array<string, mixed>>
     */
    public function parties(): array
    {
        $clientRow = $this->partyRows()->first(fn (CaseParty $p) => $p->role === $this->case->client_role);

        return $this->partyRows()->map(fn (CaseParty $p) => [
            'id'          => $p->id,
            'name'        => $p->name,
            'role'        => $p->role,
            'type'        => $p->type,
            'phone'       => $p->phone,
            'lawyer_name' => $p->lawyer_name,
            'notes'       => $p->notes,
            'isClient'    => $clientRow !== null && $p->id === $clientRow->id,
        ])->values()->all();
    }

    /** @return list<array<string, mixed>> newest first, shaped — never a `file_path` */
    public function documents(): array
    {
        return $this->documentRows()->map(fn (Document $d) => [
            'id'           => $d->id,
            'name'         => $d->name,
            'type'         => $d->file_type,
            'size'         => $d->file_size,
            'shared'       => (bool) $d->is_shared_with_client,
            'clientUpload' => (bool) $d->is_client_upload,
            'uploader'     => $d->uploader?->name,
            'date'         => $d->created_at?->format('Y-m-d'),
            'can'          => ['delete' => $this->open && $this->user->can('delete', $d)],
        ])->values()->all();
    }

    /** @return list<array<string, mixed>> newest first */
    public function notes(): array
    {
        return $this->noteRows()->map(fn (CaseNote $n) => [
            'id'      => $n->id,
            'content' => $n->content,
            'author'  => $n->author ? ['id' => $n->author->id, 'name' => $n->author->name] : null,
            'at'      => $n->created_at?->toIso8601String(),
            'date'    => $n->created_at?->format('Y-m-d'),
            // The author only (SEC-19) — see CasePolicy::deleteNote().
            'can'     => ['delete' => $this->user->can('deleteNote', [$this->case, $n])],
        ])->values()->all();
    }

    /** @return list<array<string, mixed>> */
    public function team(): array
    {
        return $this->teamRows()->map(fn (CaseTeam $m) => [
            'id'    => $m->id,
            'user'  => $m->user ? ['id' => $m->user->id, 'name' => $m->user->name] : null,
            'role'  => $m->role_in_case,
            'since' => $m->assigned_at?->format('Y-m-d'),
        ])->values()->all();
    }

    /**
     * Who may be added to the team: the set CaseTeamController::store accepts —
     * active holders of `cases.view` (by permission, LIT-11), less the
     * responsible lawyer, who already holds the file.
     *
     * @return list<array{id:string, name:string}>
     */
    public function teamCandidates(): array
    {
        return User::query()->withPermission('cases.view', includeSuper: true)
            ->when($this->case->lawyer_id, fn ($q, $id) => $q->whereKeyNot($id))
            ->orderBy('name')
            ->get(['id', 'name'])
            ->map(fn (User $u) => ['id' => $u->id, 'name' => $u->name])
            ->all();
    }

    /**
     * «الأتعاب» (FIN-04) — the fee contracts tied to this case, each with its
     * value including tax and what has been collected, and the case's overdue
     * invoices from the shared «غير المحصّل» query. Office-wide finance only.
     *
     * @return array{contracts: list<array<string, mixed>>, overdue: list<array<string, mixed>>}
     */
    public function fees(): array
    {
        $contracts = FeeContract::query()
            ->where('case_id', $this->case->id)
            ->select(['fee_contracts.id', 'contract_number', 'type', 'amount', 'installments_count', 'status'])
            ->selectSub(fn ($q) => $q->from('contract_installments')
                ->whereColumn('contract_installments.contract_id', 'fee_contracts.id')
                ->selectRaw('COALESCE(SUM(total_amount), 0)'), 'total_with_tax')
            ->selectSub(fn ($q) => $q->from('receipts as r')
                ->join('invoices as i', 'i.id', '=', 'r.invoice_id')
                ->whereNull('i.deleted_at')
                ->whereColumn('i.contract_id', 'fee_contracts.id')
                ->selectRaw('COALESCE(SUM(r.amount_collected), 0)'), 'collected')
            ->orderBy('created_at')
            ->get()
            ->map(function (FeeContract $f) {
                $total     = round((float) $f->getAttribute('total_with_tax'), 2);
                $collected = round((float) $f->getAttribute('collected'), 2);

                return [
                    'id'           => $f->id,
                    'number'       => $f->contract_number,
                    'type'         => $f->type,
                    'total'        => $total,
                    'installments' => (int) $f->installments_count,
                    'collected'    => $collected,
                    'remaining'    => round(max(0, $total - $collected), 2),
                    'status'       => $f->status->value,
                ];
            })
            ->all();

        $today   = $this->today->toDateString();
        $overdue = DB::query()
            ->fromSub(UnpaidInvoices::query()->whereIn('invoices.contract_id', FeeContract::query()
                ->where('case_id', $this->case->id)->select('id')), 'u')
            ->where('u.remaining', '>', 0)
            ->where('u.due_at', '<', $today)
            ->orderBy('u.due_at')
            ->get(['u.id', 'u.invoice_number', 'u.due_at', 'u.remaining'])
            ->map(fn ($i) => [
                'id'        => $i->id,
                'number'    => $i->invoice_number,
                'due'       => substr((string) $i->due_at, 0, 10),
                'days'      => $this->days(CarbonImmutable::parse(substr((string) $i->due_at, 0, 10))),
                'remaining' => round((float) $i->remaining, 2),
            ])
            ->all();

        return ['contracts' => $contracts, 'overdue' => $overdue];
    }

    /**
     * «السجل» — the case's audit trail in Arabic: opened, edited (with the fields
     * that changed, by their labels in lang/ar/validation.php) or closed.
     *
     * @return list<array<string, mixed>>
     */
    public function log(): array
    {
        $labels = (array) trans('validation.attributes');

        return Activity::query()
            ->where('subject_type', LegalCase::class)
            ->where('subject_id', $this->case->id)
            ->with('causer:id,name')
            ->latest()
            ->latest('id')
            ->limit(self::LOG_SHOWN)
            ->get()
            ->map(function (Activity $a) use ($labels) {
                $changed = array_keys((array) ($a->properties['attributes'] ?? []));
                $event   = (string) ($a->event ?? $a->description);

                if ($event === 'updated' && ($a->properties['attributes']['status'] ?? null) === CaseStatus::Closed->value) {
                    $event = 'closed';
                }

                return [
                    'id'      => (string) $a->id,
                    'event'   => $event,
                    'causer'  => $a->causer?->name,
                    'at'      => $a->created_at?->toIso8601String(),
                    'outcome' => $event === 'closed' ? ($a->properties['attributes']['outcome'] ?? null) : null,
                    'fields'  => $event === 'updated'
                        ? array_values(array_filter(array_map(fn (string $f) => $labels[$f] ?? null, $changed)))
                        : [],
                ];
            })
            ->all();
    }

    /* ── Memoised loads ──────────────────────────────────────────────────── */

    /** @return Collection<int, Hearing> */
    private function hearingRows(): Collection
    {
        return $this->memo['hearings'] ??= Hearing::query()->visibleTo($this->user)
            ->where('case_id', $this->case->id)
            ->with(['minutes:id,hearing_id,result,client_attendance,proceedings,court_decision,next_action', 'lawyer:id,name', 'court:id,name,city'])
            ->orderByDesc('scheduled_at')
            ->get(['id', 'case_id', 'lawyer_id', 'court_id', 'court_division', 'type', 'scheduled_at', 'status', 'reminder_days'])
            // Every row's policy check reads the case's lawyer and team: hand it
            // THIS case, never a lazy load per row.
            ->each->setRelation('legalCase', $this->case);
    }

    /** @return Collection<int, Task> */
    private function taskRows(): Collection
    {
        return $this->memo['tasks'] ??= Task::query()->visibleTo($this->user)
            ->where('case_id', $this->case->id)
            ->with('assignee:id,name')
            ->orderByRaw('CASE WHEN status = ? THEN 1 ELSE 0 END', [TaskStatus::Completed->value])
            ->orderBy('due_date')
            ->get(['id', 'case_id', 'title', 'assigned_to', 'created_by', 'priority', 'status', 'due_date', 'reminder_days'])
            ->each->setRelation('case', $this->case);
    }

    /** @return Collection<int, CaseParty> */
    private function partyRows(): Collection
    {
        return $this->memo['parties'] ??= $this->case->parties()->orderBy('created_at')->orderBy('id')->get();
    }

    /** @return Collection<int, Document> */
    private function documentRows(): Collection
    {
        return $this->memo['documents'] ??= Document::query()->visibleTo($this->user)
            ->where('case_id', $this->case->id)
            ->with('uploader:id,name')
            ->orderByDesc('created_at')
            ->get(['id', 'case_id', 'uploaded_by', 'name', 'file_type', 'file_size', 'is_client_upload', 'is_shared_with_client', 'created_at'])
            ->each->setRelation('case', $this->case);
    }

    /** @return Collection<int, CaseNote> */
    private function noteRows(): Collection
    {
        return $this->memo['notes'] ??= $this->case->notes()->with('author:id,name')->latest()->latest('id')->get();
    }

    /** @return Collection<int, CaseTeam> */
    private function teamRows(): Collection
    {
        if (! isset($this->memo['team'])) {
            $this->memo['team'] = $this->case->team()->with('user:id,name')->orderBy('assigned_at')->get();
            // The team is real access: hand the rows to the case, so the policy
            // checks after this ("is the viewer on the team?") cost no query.
            $this->case->setRelation('team', $this->memo['team']);
        }

        return $this->memo['team'];
    }

    /**
     * The client's other cases this viewer may see — open first, three of them,
     * with the total in the same query.
     *
     * @return array{total:int, items: list<array<string, mixed>>}
     */
    private function otherCases(): array
    {
        $rows = LegalCase::query()->visibleTo($this->user)
            ->where('client_id', $this->case->client_id)
            ->where('id', '!=', $this->case->id)
            ->select(['id', 'case_number', 'subject', 'status'])
            ->selectRaw('count(*) OVER () AS total')
            ->orderByRaw('CASE WHEN status IN (?, ?) THEN 1 ELSE 0 END', array_map(fn ($s) => $s->value, CaseDocket::CLOSED))
            ->orderByDesc('filed_at')
            ->limit(self::OTHER_CASES_SHOWN)
            ->get();

        return [
            'total' => (int) ($rows->first()?->getAttribute('total') ?? 0),
            'items' => $rows->map(fn (LegalCase $c) => [
                'id'      => $c->id,
                'number'  => $c->case_number,
                'subject' => $c->subject,
                'status'  => $c->status->value,
            ])->all(),
        ];
    }

    /**
     * The advisory request this case was converted from (S7) — null where the
     * office did not buy the module, so the chip never points at a 404.
     *
     * @return array<string, mixed>|null
     */
    private function origin(): ?array
    {
        if (! $this->advisory) {
            return null;
        }

        $request = $this->case->sourceRequest()->select('id', 'case_id', 'request_number', 'subject', 'assigned_to')->first();

        return $request ? [
            'id'      => $request->id,
            'number'  => $request->request_number,
            'subject' => $request->subject,
            'canView' => $this->user->can('view', $request),
        ] : null;
    }

    /** Who opened the file — the causer of its `created` entry in the audit trail. */
    private function openedBy(): ?string
    {
        $name = Activity::query()
            ->where('subject_type', LegalCase::class)
            ->where('subject_id', $this->case->id)
            ->where('description', 'created')
            // `causer_id` is a text column (it holds any morph key); compare as text.
            ->join('users', DB::raw('users.id::text'), '=', 'activity_log.causer_id')
            ->value('users.name');

        return $name !== null ? (string) $name : null;
    }

    /** Whole days from today to a date: negative in the past. */
    private function days(CarbonImmutable $at): int
    {
        return (int) $this->today->diffInDays($at->startOfDay(), false);
    }
}
