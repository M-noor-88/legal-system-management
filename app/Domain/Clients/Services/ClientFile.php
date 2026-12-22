<?php

declare(strict_types=1);

namespace App\Domain\Clients\Services;

use App\Domain\Finance\Queries\UnpaidInvoices;
use App\Enums\ClientStatus;
use App\Enums\ContractStatus;
use App\Enums\HearingStatus;
use App\Enums\InstallmentStatus;
use App\Enums\InvoiceStatus;
use App\Enums\SaudiCity;
use App\Enums\TaskStatus;
use App\Models\Client;
use App\Models\Court;
use App\Models\FeeContract;
use App\Models\Hearing;
use App\Models\Invoice;
use App\Models\LegalCase;
use App\Models\Task;
use App\Models\User;
use App\Support\Features;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;

/**
 * `/clients/{id}` — one client's file, computed for one user.
 *
 * The same two rules as the directory: every case-derived fact goes through
 * `LegalCase::visibleTo()` (and hearings/tasks through their own `visibleTo()`
 * as well), and a section exists only for a user who may see its records —
 * `visibleTo()` filters nothing for a user WITHOUT the permission.
 *
 * The overview is immediate and costs a fixed number of queries however many
 * cases, hearings or invoices the client has: each kind of record is fetched
 * once and grouped in PHP. The case list, the money tables and the portal
 * devices are deferred props, fetched when their tab is first needed.
 *
 * Dates leave as `Y-m-d` and times as `H:i`, already in the office timezone.
 */
final class ClientFile
{
    /** How far ahead «القادم لهذا العميل» looks. */
    public const UPCOMING_DAYS = 30;

    /** Open cases shown on the overview; the rest live in the cases tab. */
    public const OPEN_CASES_SHOWN = 8;

    private const UPCOMING_SHOWN = 12;

    private const ATTENTION_SHOWN = 5;

    private readonly bool $cases;

    private readonly bool $hearings;

    private readonly bool $tasks;

    private readonly bool $finance;

    private readonly CarbonImmutable $now;

    private readonly CarbonImmutable $today;

    public function __construct(private readonly User $user, private readonly Client $client)
    {
        $this->cases    = $user->permissionScope('cases.view') !== null;
        $this->hearings = $this->cases && $user->permissionScope('hearings.view') !== null;
        $this->tasks    = $this->cases && $user->permissionScope('tasks.view') !== null;
        $this->finance  = UnpaidInvoices::visibleTo($user);
        $this->now      = CarbonImmutable::now();
        $this->today    = $this->now->startOfDay();
    }

    public function seesCases(): bool
    {
        return $this->cases;
    }

    public function seesFinance(): bool
    {
        return $this->finance;
    }

    /* ── Identity ────────────────────────────────────────────────────────── */

    /** @return array<string, mixed> */
    public function identity(): array
    {
        $c       = $this->client;
        $status  = $c->status instanceof ClientStatus ? $c->status : ClientStatus::from((string) $c->status);
        $company = $c->type === 'company';

        return [
            'id'                => $c->id,
            'type'              => $c->type,
            // A company is shown by its trade name, a person by their name.
            'name'              => $company && $c->company_name ? $c->company_name : $c->name,
            'contact_name'      => $company ? $c->name : null,
            'authorized_person' => $company ? $c->authorized_person : null,
            'national_id'       => $company ? null : $c->national_id,
            'commercial_reg'    => $company ? $c->commercial_reg : null,
            'tax_number'        => $company ? $c->tax_number : null,
            'phone'             => $c->phone,
            'email'             => $c->email,
            'city'              => SaudiCity::tryFrom((string) $c->city)?->label() ?? $c->city,
            'status'            => $status->value,
            'portal_account'    => (bool) $c->portal_active,
            // Both gates: an account AND a relationship that admits it.
            'portal'            => (bool) $c->portal_active && $status->allowsPortalLogin(),
            'since'             => $c->created_at?->format('Y-m-d'),
            'notes'             => $c->notes,
        ];
    }

    /**
     * What the viewer may do from this file. The page renders a button only when
     * its key is true — never a click that ends in 403.
     *
     * @return array<string, bool>
     */
    public function abilities(): array
    {
        $u       = $this->user;
        $company = $this->client->type === 'company';

        return [
            'update'          => $u->can('update', $this->client),
            'createCase'      => $u->can('create', LegalCase::class),
            'createHearing'   => $u->can('create', Hearing::class),
            'createInvoice'   => $u->hasPermission('finance.invoices.create'),
            'createContract'  => $u->hasPermission('finance.contracts.create'),
            'registerReceipt' => $this->finance && $u->hasPermission('finance.invoices.registerReceipt'),
            'viewCasesList'   => $u->hasPermission('cases.viewAny'),
            'manageSessions'  => $u->hasPermission('clients.manageSessions'),
            // Individuals have no legal file (the route 404s); they may have requests.
            'legalFile'       => $company && Features::enabled('advisory')
                && $u->hasPermission('advisory.companies.view') && $u->can('viewAdvisory', $this->client),
            'legalRequests'   => ! $company && Features::enabled('advisory')
                && $u->hasPermission('advisory.requests.viewAny'),
        ];
    }

    /* ── The overview (immediate) ────────────────────────────────────────── */

    /** @return array<string, mixed> */
    public function summary(): array
    {
        $openCases = $this->cases ? $this->openCases() : new Collection();
        $hearings  = $this->hearings ? $this->hearings($openCases->pluck('id')->all()) : new Collection();
        $tasks     = $this->tasks ? $this->openTasks() : new Collection();
        $invoices  = $this->finance ? $this->unpaid() : collect();

        $summary = [
            // The instant every row on the page is judged against, in office time.
            'now'       => $this->now->format('Y-m-d H:i'),
            'counts'    => [
                'cases'   => $this->cases ? $this->caseCounts() : null,
                'overdue' => $this->finance ? $invoices->filter(fn ($i) => $i->due_at < $this->today->toDateString())->count() : null,
            ],
            'attention' => $this->attention($hearings, $invoices),
            'openCases' => $this->cases ? $openCases->take(self::OPEN_CASES_SHOWN)
                ->map(fn (LegalCase $case) => $this->openCase($case, $hearings, $tasks))->values()->all() : null,
            'upcoming'  => $this->upcoming($hearings, $tasks, $invoices),
            'access'    => ['cases' => $this->cases, 'hearings' => $this->hearings, 'tasks' => $this->tasks],
        ];

        if ($this->finance) {
            $summary['money'] = $this->money($invoices);
        }

        return $summary;
    }

    /** @return array{open:int, closed:int, total:int} */
    private function caseCounts(): array
    {
        $row = $this->clientCases()->toBase()
            ->selectRaw(
                'count(*) AS total, count(*) FILTER (WHERE status IN (?, ?, ?)) AS open',
                $this->values(ClientDirectory::OPEN_CASES),
            )
            ->first();

        return [
            'open'   => (int) $row->open,
            'closed' => (int) $row->total - (int) $row->open,
            'total'  => (int) $row->total,
        ];
    }

    private function openCases(): Collection
    {
        return $this->clientCases()
            ->whereIn('status', $this->values(ClientDirectory::OPEN_CASES))
            ->with(['court:id,name,city', 'lawyer:id,name', 'parties:id,case_id,name,role'])
            ->orderByDesc('filed_at')
            ->orderByDesc('created_at')
            ->get(['id', 'case_number', 'subject', 'type', 'client_role', 'status', 'court_id', 'court_division', 'lawyer_id', 'filed_at', 'created_at']);
    }

    /**
     * Every scheduled hearing on the client's visible cases (past ones are the
     * «بانتظار المحضر» list, future ones the docket), plus the held hearings of
     * the open cases — whose minutes say where each case stands. One query and
     * four eager loads, whatever the client's history.
     *
     * @param  list<string>  $openIds
     */
    private function hearings(array $openIds): Collection
    {
        return Hearing::query()->visibleTo($this->user)
            ->whereIn('case_id', $this->clientCases()->select('id'))
            ->where(fn (Builder $q) => $q
                ->where('status', HearingStatus::Scheduled->value)
                ->orWhere(fn (Builder $held) => $held
                    ->where('status', HearingStatus::Completed->value)
                    ->whereIn('case_id', $openIds)))
            ->with([
                'minutes:id,hearing_id,result,court_decision,next_action',
                'court:id,name,city',
                'lawyer:id,name',
                'legalCase:id,case_number,subject,lawyer_id',
            ])
            ->orderBy('scheduled_at')
            ->get(['id', 'case_id', 'lawyer_id', 'court_id', 'type', 'scheduled_at', 'status']);
    }

    private function openTasks(): Collection
    {
        return Task::query()->visibleTo($this->user)
            ->whereIn('case_id', $this->clientCases()->select('id'))
            ->where('status', '!=', TaskStatus::Completed->value)
            ->with(['case:id,case_number', 'assignee:id,name'])
            ->orderBy('due_date')
            ->get(['id', 'title', 'case_id', 'assigned_to', 'priority', 'status', 'due_date']);
    }

    /** The client's invoices that still carry a balance — one query. */
    private function unpaid(): \Illuminate\Support\Collection
    {
        return DB::query()
            ->fromSub(UnpaidInvoices::query()->where('invoices.client_id', $this->client->id), 'u')
            ->where('u.remaining', '>', 0)
            ->leftJoin('fee_contracts as fc', 'fc.id', '=', 'u.contract_id')
            ->leftJoin('contract_installments as ci', 'ci.id', '=', 'u.installment_id')
            ->orderBy('u.due_at')
            ->select([
                'u.id', 'u.invoice_number', 'u.issued_at', 'u.due_at', 'u.status', 'u.total', 'u.remaining',
                'fc.contract_number', 'ci.installment_number',
            ])
            ->selectSub($this->firstItem('u.id'), 'first_item')
            ->get();
    }

    /**
     * «يحتاج متابعة» — hearings that passed without minutes on the client's
     * visible cases, and (finance only) the client's overdue invoices.
     *
     * @return list<array<string, mixed>>
     */
    private function attention(Collection $hearings, \Illuminate\Support\Collection $invoices): array
    {
        $missed = $hearings
            ->filter(fn (Hearing $h) => $h->status === HearingStatus::Scheduled && $h->scheduled_at->lt($this->now))
            ->take(self::ATTENTION_SHOWN)
            ->map(fn (Hearing $h) => [
                'kind'   => 'hearing',
                'id'     => $h->id,
                'case'   => ['id' => $h->case_id, 'number' => $h->legalCase?->case_number, 'subject' => $h->legalCase?->subject],
                'date'   => $h->scheduled_at->format('Y-m-d'),
                'time'   => $h->scheduled_at->format('H:i'),
                'days'   => $this->days($h->scheduled_at->format('Y-m-d')),
                'court'  => $this->courtName($h->court),
                'lawyer' => $h->lawyer?->name,
                'can'    => [
                    'view'       => $this->user->can('view', $h),
                    'addMinutes' => $this->user->can('addMinutes', $h),
                ],
            ]);

        $overdue = $invoices
            ->filter(fn ($i) => $i->due_at < $this->today->toDateString())
            ->take(self::ATTENTION_SHOWN)
            ->map(fn ($i) => [
                'kind'    => 'invoice',
                'id'      => $i->id,
                'number'  => $i->invoice_number,
                'label'   => $this->invoiceLabel($i->installment_number, $i->contract_number, $i->first_item),
                'amount'  => round((float) $i->remaining, 2),
                'date'    => substr((string) $i->due_at, 0, 10),
                'days'    => $this->days((string) $i->due_at),
            ]);

        return [...$missed->values()->all(), ...$overdue->values()->all()];
    }

    /** @return array<string, mixed> */
    private function openCase(LegalCase $case, Collection $hearings, Collection $tasks): array
    {
        $mine = $hearings->where('case_id', $case->id);

        $last = $mine->filter(fn (Hearing $h) => $h->status === HearingStatus::Completed)->last();
        $next = $mine->first(fn (Hearing $h) => $h->status === HearingStatus::Scheduled && $h->scheduled_at->gte($this->now));
        $miss = $mine->filter(fn (Hearing $h) => $h->status === HearingStatus::Scheduled && $h->scheduled_at->lt($this->now))->last();
        $task = $tasks->first(fn (Task $t) => $t->case_id === $case->id);

        return [
            ...$this->caseHead($case),
            'last'   => $last ? [
                'id'       => $last->id,
                'date'     => $last->scheduled_at->format('Y-m-d'),
                'result'   => $last->minutes?->result,
                'decision' => $last->minutes?->court_decision,
            ] : null,
            'nextAction' => $last?->minutes?->next_action,
            'task'   => $task ? [
                'id'     => $task->id,
                'title'  => $task->title,
                'status' => $task->status instanceof TaskStatus ? $task->status->value : (string) $task->status,
                'date'   => $task->due_date->format('Y-m-d'),
            ] : null,
            'next'   => $next ? [
                'id'   => $next->id,
                'date' => $next->scheduled_at->format('Y-m-d'),
                'time' => $next->scheduled_at->format('H:i'),
                'type' => $next->type,
                'days' => $this->days($next->scheduled_at->format('Y-m-d')),
            ] : null,
            'missed' => $miss ? [
                'id'   => $miss->id,
                'date' => $miss->scheduled_at->format('Y-m-d'),
                'time' => $miss->scheduled_at->format('H:i'),
            ] : null,
        ];
    }

    /**
     * «القادم لهذا العميل» — the next 30 days of hearings, open-task deadlines
     * and (finance only) invoice due dates, merged into one dated list.
     *
     * @return list<array<string, mixed>>
     */
    private function upcoming(Collection $hearings, Collection $tasks, \Illuminate\Support\Collection $invoices): array
    {
        $until = $this->today->addDays(self::UPCOMING_DAYS)->toDateString();
        $today = $this->today->toDateString();
        $rows  = [];

        foreach ($hearings as $h) {
            $date = $h->scheduled_at->format('Y-m-d');
            if ($h->status !== HearingStatus::Scheduled || $h->scheduled_at->lt($this->now) || $date > $until) {
                continue;
            }
            $rows[] = [
                'kind'   => 'hearing',
                'id'     => $h->id,
                'date'   => $date,
                'time'   => $h->scheduled_at->format('H:i'),
                'title'  => $h->legalCase?->subject,
                'code'   => $h->legalCase?->case_number,
                'type'   => $h->type,
                'court'  => $this->courtName($h->court),
                'person' => $h->lawyer?->name,
                'href'   => $this->user->can('view', $h) ? "/hearings/{$h->id}" : "/cases/{$h->case_id}",
            ];
        }

        foreach ($tasks as $t) {
            $date = $t->due_date->format('Y-m-d');
            if ($date < $today || $date > $until) {
                continue;
            }
            $rows[] = [
                'kind'     => 'task',
                'id'       => $t->id,
                'date'     => $date,
                'time'     => null,
                'title'    => $t->title,
                'code'     => $t->case?->case_number,
                'person'   => $t->assignee?->name,
                'priority' => $t->priority,
                'status'   => $t->status instanceof TaskStatus ? $t->status->value : (string) $t->status,
                'href'     => "/tasks/{$t->id}",
            ];
        }

        foreach ($invoices as $i) {
            $date = substr((string) $i->due_at, 0, 10);
            if ($date < $today || $date > $until) {
                continue;
            }
            $rows[] = [
                'kind'   => 'invoice',
                'id'     => $i->id,
                'date'   => $date,
                'time'   => null,
                'title'  => $this->invoiceLabel($i->installment_number, $i->contract_number, $i->first_item),
                'code'   => $i->invoice_number,
                'amount' => round((float) $i->remaining, 2),
                'issued' => substr((string) $i->issued_at, 0, 10),
                'status' => $i->status,
                'href'   => "/finance/invoices/{$i->id}",
            ];
        }

        usort($rows, fn ($a, $b) => [$a['date'], $a['time'] ?? '99:99'] <=> [$b['date'], $b['time'] ?? '99:99']);

        return array_slice($rows, 0, self::UPCOMING_SHOWN);
    }

    /**
     * The side card's money: what the ACTIVE fee contracts are worth including
     * tax (the installments' totals), what has been collected against them, and
     * what is overdue on any of the client's invoices.
     *
     * @return array<string, mixed>
     */
    private function money(\Illuminate\Support\Collection $invoices): array
    {
        $active = ContractStatus::Active->value;

        $row = DB::query()
            ->selectSub(fn ($q) => $q->from('contract_installments as ci')
                ->join('fee_contracts as fc', 'fc.id', '=', 'ci.contract_id')
                ->where('fc.client_id', $this->client->id)->where('fc.status', $active)
                ->selectRaw('COALESCE(SUM(ci.total_amount), 0)'), 'contracted')
            ->selectSub(fn ($q) => $q->from('receipts as r')
                ->join('invoices as i', 'i.id', '=', 'r.invoice_id')
                ->join('fee_contracts as fc', 'fc.id', '=', 'i.contract_id')
                ->whereNull('i.deleted_at')
                ->where('fc.client_id', $this->client->id)->where('fc.status', $active)
                ->selectRaw('COALESCE(SUM(r.amount_collected), 0)'), 'collected')
            ->selectSub(fn ($q) => $q->from('fee_contracts')
                ->where('client_id', $this->client->id)->where('status', $active)
                ->selectRaw('count(*)'), 'contracts')
            ->first();

        $contracted = round((float) $row->contracted, 2);
        $collected  = round((float) $row->collected, 2);
        $today      = $this->today->toDateString();

        return [
            'contracted' => $contracted,
            'collected'  => $collected,
            'remaining'  => round(max(0, $contracted - $collected), 2),
            'contracts'  => (int) $row->contracts,
            'overdue'    => round((float) $invoices->filter(fn ($i) => $i->due_at < $today)->sum('remaining'), 2),
            'balance'    => round((float) $invoices->sum('remaining'), 2),
        ];
    }

    /* ── Deferred tabs ───────────────────────────────────────────────────── */

    /**
     * Every visible case of the client, open first. Next hearing and the oldest
     * hearing still awaiting minutes ride along as sub-selects, through the
     * hearings' own scope — five queries, constant in the row count.
     *
     * @return list<array<string, mixed>>
     */
    public function caseList(): array
    {
        $query = $this->clientCases()
            ->with(['court:id,name,city', 'lawyer:id,name', 'parties:id,case_id,name,role'])
            ->select(['legal_cases.id', 'case_number', 'subject', 'type', 'client_role', 'status', 'outcome',
                'court_id', 'court_division', 'lawyer_id', 'filed_at', 'closed_at', 'legal_cases.created_at']);

        if ($this->hearings) {
            $scheduled = fn () => Hearing::query()->visibleTo($this->user)
                ->where('hearings.status', HearingStatus::Scheduled->value)
                ->whereColumn('hearings.case_id', 'legal_cases.id');

            $query
                ->selectSub($scheduled()->where('hearings.scheduled_at', '>=', $this->now)->selectRaw('min(hearings.scheduled_at)'), 'next_hearing_at')
                ->selectSub($scheduled()->where('hearings.scheduled_at', '<', $this->now)->selectRaw('max(hearings.scheduled_at)'), 'missed_hearing_at');
        }

        $open = $this->values(ClientDirectory::OPEN_CASES);

        return $query
            ->orderByRaw('CASE WHEN status IN (?, ?, ?) THEN 0 ELSE 1 END', $open)
            ->orderByDesc('filed_at')
            ->orderByDesc('legal_cases.created_at')
            ->get()
            ->map(fn (LegalCase $case) => [
                ...$this->caseHead($case),
                'open'    => in_array($case->status->value, $open, true),
                'outcome' => $case->outcome?->value,
                'next'    => $this->moment($case->getAttribute('next_hearing_at')),
                'missed'  => $this->moment($case->getAttribute('missed_hearing_at')),
            ])
            ->all();
    }

    /**
     * The client's fee contracts and invoices, each with what has been collected
     * on it — two queries, both against the receipts ledger.
     *
     * @return array{contracts: list<array<string, mixed>>, invoices: list<array<string, mixed>>}
     */
    public function financeTab(): array
    {
        $today = $this->today->toDateString();

        $collected = fn ($q) => $q->from('receipts as r')
            ->join('invoices as i', 'i.id', '=', 'r.invoice_id')
            ->whereNull('i.deleted_at')
            ->whereColumn('i.contract_id', 'fee_contracts.id')
            ->selectRaw('COALESCE(SUM(r.amount_collected), 0)');

        $contracts = FeeContract::query()
            ->where('client_id', $this->client->id)
            ->with('case:id,case_number,subject')
            ->select(['fee_contracts.id', 'contract_number', 'case_id', 'type', 'amount', 'tax_inclusive', 'installments_count', 'status', 'created_at'])
            ->selectSub(fn ($q) => $q->from('contract_installments')
                ->whereColumn('contract_installments.contract_id', 'fee_contracts.id')
                ->selectRaw('COALESCE(SUM(total_amount), 0)'), 'total_with_tax')
            ->selectSub(fn ($q) => $q->from('contract_installments')
                ->whereColumn('contract_installments.contract_id', 'fee_contracts.id')
                ->where('status', InstallmentStatus::Paid->value)
                ->selectRaw('count(*)'), 'paid_installments')
            ->selectSub($collected, 'collected')
            ->orderByDesc('created_at')
            ->get()
            ->map(fn (FeeContract $f) => [
                'id'            => $f->id,
                'number'        => $f->contract_number,
                'case'          => $f->case ? ['id' => $f->case->id, 'number' => $f->case->case_number, 'subject' => $f->case->subject] : null,
                'type'          => $f->type,
                'amount'        => round((float) $f->amount, 2),
                'taxInclusive'  => (bool) $f->tax_inclusive,
                'total'         => round((float) $f->getAttribute('total_with_tax'), 2),
                'installments'  => (int) $f->installments_count,
                'paid'          => (int) $f->getAttribute('paid_installments'),
                'collected'     => round((float) $f->getAttribute('collected'), 2),
                'status'        => $f->status->value,
            ])
            ->all();

        $paid = DB::table('receipts')
            ->selectRaw('invoice_id, SUM(amount_collected) AS paid, MAX(paid_at) AS last_paid')
            ->groupBy('invoice_id');

        $invoices = Invoice::query()
            ->where('invoices.client_id', $this->client->id)
            ->leftJoinSub($paid, 'p', 'p.invoice_id', '=', 'invoices.id')
            ->leftJoin('fee_contracts as fc', 'fc.id', '=', 'invoices.contract_id')
            ->leftJoin('contract_installments as ci', 'ci.id', '=', 'invoices.installment_id')
            ->orderByDesc('invoices.issued_at')
            ->orderByDesc('invoices.invoice_number')
            ->select([
                'invoices.id', 'invoices.invoice_number', 'invoices.issued_at', 'invoices.due_at', 'invoices.total',
                'invoices.status', 'p.paid', 'p.last_paid', 'fc.contract_number', 'ci.installment_number',
            ])
            ->selectSub($this->firstItem('invoices.id'), 'first_item')
            ->get()
            ->map(function (Invoice $i) use ($today) {
                $remaining = round((float) $i->total - (float) $i->getAttribute('paid'), 2);
                $status    = $i->status instanceof InvoiceStatus ? $i->status->value : (string) $i->status;
                $due       = $i->due_at?->format('Y-m-d');
                // Overdue is a date fact, not a stored state (see UnpaidInvoices).
                $late      = $remaining > 0 && $due !== null && $due < $today
                    && in_array($status, array_map(fn ($s) => $s->value, UnpaidInvoices::STATUSES), true);

                return [
                    'id'        => $i->id,
                    'number'    => $i->invoice_number,
                    'label'     => $this->invoiceLabel($i->getAttribute('installment_number'), $i->getAttribute('contract_number'), $i->getAttribute('first_item')),
                    'issued'    => $i->issued_at?->format('Y-m-d'),
                    'due'       => $due,
                    'dueDays'   => $due ? $this->days($due) : null,
                    'paidAt'    => $i->getAttribute('last_paid') ? substr((string) $i->getAttribute('last_paid'), 0, 10) : null,
                    'total'     => round((float) $i->total, 2),
                    'remaining' => max(0, $remaining),
                    'status'    => $late ? InvoiceStatus::Overdue->value : $status,
                ];
            })
            ->all();

        return ['contracts' => $contracts, 'invoices' => $invoices];
    }

    /* ── Helpers ─────────────────────────────────────────────────────────── */

    /** The client's cases this user may see. */
    private function clientCases(): Builder
    {
        return LegalCase::query()->visibleTo($this->user)->where('legal_cases.client_id', $this->client->id);
    }

    /** @return array<string, mixed> */
    private function caseHead(LegalCase $case): array
    {
        return [
            'id'          => $case->id,
            'number'      => $case->case_number,
            'subject'     => $case->subject,
            'type'        => $case->type,
            'client_role' => $case->client_role,
            'status'      => $case->status->value,
            'court'       => $this->courtName($case->court),
            'division'    => $case->court_division,
            'lawyer'      => $case->lawyer?->name,
            'parties'     => $case->parties->map(fn ($p) => ['name' => $p->name, 'role' => $p->role])->values()->all(),
        ];
    }

    /**
     * «الدفعة الثانية — FC-006» for an installment invoice, the contract number
     * for a contract invoice, and the first line's description for an invoice
     * issued outside any contract.
     */
    private function invoiceLabel(mixed $installment, mixed $contract, mixed $firstItem = null): ?string
    {
        if ($installment && $contract) {
            return 'الدفعة '.self::ordinal((int) $installment).' — '.$contract;
        }

        return $contract ? (string) $contract : ($firstItem ? (string) $firstItem : null);
    }

    /** The description of an invoice's first line — a correlated sub-select. */
    private function firstItem(string $invoiceIdColumn): \Closure
    {
        return fn ($q) => $q->from('invoice_items')
            ->whereColumn('invoice_items.invoice_id', $invoiceIdColumn)
            ->orderBy('invoice_items.id')
            ->limit(1)
            ->select('invoice_items.description');
    }

    /** Feminine ordinal for «الدفعة …»: 1 → «الأولى» … 10 → «العاشرة», then «رقم 11». */
    public static function ordinal(int $n): string
    {
        $words = ['الأولى', 'الثانية', 'الثالثة', 'الرابعة', 'الخامسة', 'السادسة', 'السابعة', 'الثامنة', 'التاسعة', 'العاشرة'];

        return $words[$n - 1] ?? 'رقم '.$n;
    }

    /** @return array{date:string, time:string, days:int}|null */
    private function moment(mixed $value): ?array
    {
        if (! $value) {
            return null;
        }

        $at = CarbonImmutable::parse((string) $value);

        return ['date' => $at->format('Y-m-d'), 'time' => $at->format('H:i'), 'days' => $this->days($at->format('Y-m-d'))];
    }

    private function days(string $date): int
    {
        return (int) $this->today->diffInDays(CarbonImmutable::parse(substr($date, 0, 10)), false);
    }

    private function courtName(?Court $court): ?string
    {
        if (! $court) {
            return null;
        }

        return $court->city ? "{$court->name} · {$court->city}" : $court->name;
    }

    /** @param  list<\BackedEnum>  $cases @return list<string> */
    private function values(array $cases): array
    {
        return array_map(fn (\BackedEnum $c) => (string) $c->value, $cases);
    }
}
