<?php

declare(strict_types=1);

namespace App\Domain\Hearings\Services;

use App\Domain\Cases\Services\CaseDocket;
use App\Domain\Cases\Services\CaseService;
use App\Enums\HearingStatus;
use App\Enums\TaskStatus;
use App\Models\Document;
use App\Models\Hearing;
use App\Models\Task;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Collection;

/**
 * `/hearings/{id}` — the hearing sheet, computed for one user — and the context
 * the minutes form reads beside it.
 *
 * The sheet changes with the sitting's phase (Hearing::phaseAt): an upcoming
 * one is preparation, a passed one without minutes is an urgent action, a held
 * one is an official record. The same rules as the case file hold: every
 * record kind goes through its own `visibleTo()`, a section exists only for a
 * viewer who may see its records, and each kind is loaded once.
 */
final class HearingSheet
{
    private readonly bool $tasks;

    private readonly bool $documents;

    private readonly CarbonImmutable $now;

    private readonly CarbonImmutable $today;

    /** @var array<string, mixed> */
    private array $memo = [];

    public function __construct(private readonly User $user, private readonly Hearing $hearing)
    {
        $this->tasks     = $user->permissionScope('tasks.view') !== null;
        $this->documents = $user->permissionScope('documents.view') !== null;
        $this->now       = CarbonImmutable::now();
        $this->today     = $this->now->startOfDay();
    }

    public function seesTasks(): bool
    {
        return $this->tasks;
    }

    public function seesDocuments(): bool
    {
        return $this->documents;
    }

    public function now(): string
    {
        return $this->now->format('Y-m-d H:i');
    }

    public function phase(): string
    {
        return $this->hearing->phaseAt($this->now);
    }

    /* ── The sitting ─────────────────────────────────────────────────────── */

    /** Is the sitting's case still open — may a next sitting or a task be added to it? */
    public function caseOpen(): bool
    {
        $case = $this->loaded()->legalCase;

        return $case !== null && ! in_array($case->status, CaseDocket::CLOSED, true);
    }

    /** @return array<string, mixed> */
    public function identity(): array
    {
        $h = $this->loaded();

        $case = $h->legalCase;
        $m    = $h->minutes;

        return [
            ...$this->moment($h->scheduled_at),
            'id'       => $h->id,
            'type'     => $h->type,
            'status'   => $h->status->value,
            'phase'    => $this->phase(),
            'notes'    => $h->notes,
            'court'    => $h->court ? ['name' => $h->court->name, 'city' => $h->court->city, 'label' => CaseDocket::courtName($h->court)] : null,
            'division' => $h->court_division,
            'lawyer'   => $h->lawyer ? ['id' => $h->lawyer->id, 'name' => $h->lawyer->name] : null,
            'reminder' => [
                'days' => (int) $h->reminder_days,
                'at'   => $h->reminderAt()?->format('Y-m-d H:i'),
                'sent' => $h->reminder_sent_at?->format('Y-m-d H:i'),
            ],
            'minutes'  => $m ? [
                'result'      => $m->result,
                'attendance'  => $m->client_attendance,
                'proceedings' => $m->proceedings,
                'decision'    => $m->court_decision,
                'nextAction'  => $m->next_action,
                'nextDate'    => $m->next_hearing_at?->format('Y-m-d'),
                'nextTime'    => $m->next_hearing_at && $m->next_hearing_at->format('H:i') !== '00:00' ? $m->next_hearing_at->format('H:i') : null,
                'recorded'    => $m->created_at?->format('Y-m-d'),
            ] : null,
            'case'     => $case ? [
                'id'          => $case->id,
                'number'      => $case->case_number,
                'subject'     => $case->subject,
                'type'        => $case->type,
                'client_role' => $case->client_role,
                'open'        => ! in_array($case->status, CaseDocket::CLOSED, true),
                'filed'       => $case->filed_at?->format('Y-m-d'),
                'najiz'       => $case->najiz_case_number,
                'client'      => $case->client ? CaseService::clientName($case->client) : null,
                'parties'     => $case->parties->map(fn ($p) => ['name' => $p->name, 'role' => $p->role])->values()->all(),
                'canView'     => $this->user->can('view', $case),
            ] : null,
        ];
    }

    /**
     * What the viewer may do from this sheet, by phase (LIT-07): no minutes for
     * a sitting that has not happened yet, a held one stays editable, a
     * cancelled one is read-only.
     *
     * @return array<string, bool>
     */
    public function abilities(): array
    {
        $u       = $this->user;
        $h       = $this->loaded();
        $phase   = $this->phase();
        $minutes = $h->minutes;
        $open    = $this->caseOpen();

        return [
            'update'      => $phase !== 'cancelled' && $u->can('update', $h),
            'cancel'      => $phase === 'upcoming' && $minutes === null && $u->can('cancel', $h),
            'addMinutes'  => ($phase === 'missing' || ($phase === 'held' && $minutes === null)) && $u->can('addMinutes', $h),
            'editMinutes' => $phase === 'held' && $minutes !== null && $u->can('addMinutes', $h),
            'createTask'  => $open && $u->can('create', Task::class),
        ];
    }

    /* ── The case around it ──────────────────────────────────────────────── */

    /**
     * «جلسات هذه القضية» — the case's sittings in order, this one among them.
     *
     * @return list<array<string, mixed>>
     */
    public function series(): array
    {
        return $this->seriesRows()->map(fn (Hearing $h) => [
            ...$this->moment($h->scheduled_at),
            'id'      => $h->id,
            'type'    => $h->type,
            'status'  => $h->status->value,
            'phase'   => $h->phaseAt($this->now),
            'result'  => $h->minutes?->result,
            'current' => $h->id === $this->hearing->id,
        ])->values()->all();
    }

    /**
     * «ما انتهت إليه الجلسة السابقة» — the last HELD sitting before this one,
     * with its minutes.
     *
     * @return array<string, mixed>|null
     */
    public function previous(): ?array
    {
        $at   = $this->hearing->scheduled_at;
        $prev = $this->seriesRows()
            ->filter(fn (Hearing $h) => $h->id !== $this->hearing->id && $h->status === HearingStatus::Completed && $h->scheduled_at->lt($at))
            ->last();

        if (! $prev) {
            return null;
        }

        $m = $prev->minutes;

        return [
            ...$this->moment($prev->scheduled_at),
            'id'      => $prev->id,
            'type'    => $prev->type,
            'minutes' => $m ? [
                'result'      => $m->result,
                'attendance'  => $m->client_attendance,
                'proceedings' => $m->proceedings,
                'decision'    => $m->court_decision,
                'nextAction'  => $m->next_action,
            ] : null,
        ];
    }

    /**
     * The next sitting in the series after this one — not cancelled.
     *
     * @return array<string, mixed>|null
     */
    public function next(): ?array
    {
        $at   = $this->hearing->scheduled_at;
        $next = $this->seriesRows()
            ->first(fn (Hearing $h) => $h->id !== $this->hearing->id && $h->status !== HearingStatus::Cancelled && $h->scheduled_at->gt($at));

        return $next ? [
            ...$this->moment($next->scheduled_at),
            'id'    => $next->id,
            'type'  => $next->type,
            'phase' => $next->phaseAt($this->now),
        ] : null;
    }

    /**
     * The case's open tasks, earliest due first. The upcoming sheet shows those
     * due by the sitting («التحضير للجلسة»); the others show them all.
     *
     * @return list<array<string, mixed>>
     */
    public function tasks(): array
    {
        if (! $this->tasks || ! $this->hearing->case_id) {
            return [];
        }

        return Task::query()->visibleTo($this->user)
            ->where('case_id', $this->hearing->case_id)
            ->where('status', '!=', TaskStatus::Completed->value)
            ->with('assignee:id,name')
            ->orderBy('due_date')
            ->orderBy('title')
            ->get(['id', 'case_id', 'title', 'assigned_to', 'created_by', 'priority', 'status', 'due_date'])
            ->map(fn (Task $t) => [
                'id'       => $t->id,
                'title'    => $t->title,
                'status'   => $t->status->value,
                'priority' => $t->priority,
                'due'      => $t->due_date->format('Y-m-d'),
                'days'     => (int) $this->today->diffInDays(CarbonImmutable::parse($t->due_date->format('Y-m-d')), false),
                'assignee' => $t->assignee?->name,
                'can'      => [
                    'view'     => $this->user->can('view', $t),
                    'complete' => $this->user->can('complete', $t),
                ],
            ])
            ->all();
    }

    /**
     * «مستندات للجلسة» — the case's documents, shaped: the name, the type, who
     * uploaded it and when. Never a `file_path` (SEC-08); the download route
     * resolves the file on the server.
     *
     * @return list<array<string, mixed>>
     */
    public function documents(): array
    {
        if (! $this->documents || ! $this->hearing->case_id) {
            return [];
        }

        return Document::query()->visibleTo($this->user)
            ->where('case_id', $this->hearing->case_id)
            ->with('uploader:id,name')
            ->orderByDesc('created_at')
            ->get(['id', 'case_id', 'uploaded_by', 'name', 'file_type', 'created_at'])
            ->map(fn (Document $d) => [
                'id'       => $d->id,
                'name'     => $d->name,
                'type'     => $d->file_type,
                'uploader' => $d->uploader?->name,
                'date'     => $d->created_at?->format('Y-m-d'),
            ])
            ->all();
    }

    /* ── Memoised loads ──────────────────────────────────────────────────── */

    /**
     * The sitting with everything the sheet reads. `load`, not `loadMissing`:
     * a caller that loaded `legalCase` with two columns would otherwise leave
     * the sheet reading a case without its number or subject. Once per sheet.
     */
    private function loaded(): Hearing
    {
        if (! isset($this->memo['loaded'])) {
            $this->hearing->load([
                'legalCase:id,case_number,subject,type,client_id,client_role,status,lawyer_id,najiz_case_number,filed_at',
                'legalCase.client:id,name,company_name,type',
                // In the order they were added — our client's own row comes first (CaseService::open).
                'legalCase.parties' => fn ($q) => $q->select(['id', 'case_id', 'name', 'role'])->orderBy('created_at')->orderBy('id'),
                'lawyer:id,name',
                'court:id,name,city',
                'minutes',
            ]);
            $this->memo['loaded'] = true;
        }

        return $this->hearing;
    }

    /** @return Collection<int, Hearing> */
    private function seriesRows(): Collection
    {
        return $this->memo['series'] ??= Hearing::query()->visibleTo($this->user)
            ->where('case_id', $this->hearing->case_id)
            ->with('minutes:id,hearing_id,result,client_attendance,proceedings,court_decision,next_action')
            ->orderBy('scheduled_at')
            ->orderBy('id')
            ->get(['id', 'case_id', 'lawyer_id', 'type', 'scheduled_at', 'status']);
    }

    /** @return array{date:string, time:string, days:int} */
    private function moment(mixed $value): array
    {
        $at = CarbonImmutable::parse($value);

        return [
            'date' => $at->format('Y-m-d'),
            'time' => $at->format('H:i'),
            'days' => (int) $this->today->diffInDays($at->startOfDay(), false),
        ];
    }
}
