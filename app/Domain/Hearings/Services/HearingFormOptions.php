<?php

declare(strict_types=1);

namespace App\Domain\Hearings\Services;

use App\Domain\Cases\Services\CaseDocket;
use App\Domain\Cases\Services\CaseService;
use App\Enums\HearingStatus;
use App\Models\Court;
use App\Models\Hearing;
use App\Models\LegalCase;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * What the one hearing form (schedule and edit) offers, computed for one user.
 *
 *  - **The cases are the viewer's own reach** (SEC-12): open cases through
 *    `LegalCase::visibleTo()`, and none at all without `cases.view` — the old
 *    list offered every open case in the office to anyone who could schedule.
 *    Each carries what picking it fills in (court, division, lawyer — LIT-18)
 *    and what the form warns about (a sitting still waiting for its minutes).
 *  - **The lawyers are a permission, never a role name** (LIT-11): every active
 *    holder of `hearings.addMinutes` — whoever may attend and record a sitting.
 *  - **The lawyer's day** is computed only when the form asks for it
 *    (`Inertia::optional`), as the date or the lawyer changes.
 */
final class HearingFormOptions
{
    public function __construct(private readonly User $user) {}

    /**
     * Every open case the viewer may see, newest number last.
     *
     * @return list<array<string, mixed>>
     */
    public function cases(): array
    {
        if ($this->user->permissionScope('cases.view') === null) {
            return [];
        }

        $cases = LegalCase::query()->visibleTo($this->user)
            ->whereIn('legal_cases.status', array_map(fn ($s) => $s->value, CaseDocket::ACTIVE))
            ->select(['id', 'case_number', 'subject', 'client_id', 'client_role', 'lawyer_id', 'court_id', 'court_division', 'filed_at', 'status'])
            ->with(['client:id,name,company_name,type', 'parties' => fn ($q) => $q->select(['id', 'case_id', 'name', 'role'])->orderBy('created_at')->orderBy('id')])
            ->orderBy('case_number')
            ->get();

        // The sittings beside each case are facts about HEARINGS: through their
        // own visibleTo(), and only for a viewer who sees hearings at all.
        $ids    = $this->user->permissionScope('hearings.view') !== null ? $cases->pluck('id')->all() : [];
        $last   = $ids ? $this->lastSittingFor($ids) : collect();
        $missed = $ids ? $this->missedFor($ids) : collect();

        return $cases->map(fn (LegalCase $c) => $this->caseOption($c, $last->get($c->id), $missed->get($c->id)))->all();
    }

    /** @return array<string, mixed> */
    public function caseOption(LegalCase $c, ?Hearing $last = null, ?Hearing $missed = null): array
    {
        $now = CarbonImmutable::now();

        return [
            'id'          => $c->id,
            'number'      => $c->case_number,
            'subject'     => $c->subject,
            'client'      => $c->client ? CaseService::clientName($c->client) : null,
            'clientType'  => $c->client?->type,
            'client_role' => $c->client_role,
            'parties'     => $c->relationLoaded('parties')
                ? $c->parties->map(fn ($p) => ['name' => $p->name, 'role' => $p->role])->values()->all()
                : [],
            'court_id'    => $c->court_id,
            'division'    => $c->court_division,
            'lawyer_id'   => $c->lawyer_id,
            'filed'       => $c->filed_at?->format('Y-m-d'),
            'last'        => $last ? [
                'id'    => $last->id,
                'date'  => $last->scheduled_at->format('Y-m-d'),
                'time'  => $last->scheduled_at->format('H:i'),
                'phase' => $last->phaseAt($now),
            ] : null,
            'missed'      => $missed ? [
                'id'   => $missed->id,
                'date' => $missed->scheduled_at->format('Y-m-d'),
                'time' => $missed->scheduled_at->format('H:i'),
                'can'  => ['addMinutes' => $this->user->can('addMinutes', $missed)],
            ] : null,
        ];
    }

    /** @return list<array{id:int, name:string, city:string|null}> */
    public function courts(): array
    {
        return Court::query()->orderBy('city')->orderBy('name')->get(['id', 'name', 'city'])
            ->map(fn (Court $c) => ['id' => $c->id, 'name' => $c->name, 'city' => $c->city])
            ->all();
    }

    /**
     * The attending-lawyer list. `$keep` is the hearing's current lawyer on
     * the edit form — listed even if they no longer qualify, so saving an
     * unrelated change never silently reassigns the sitting.
     *
     * @return list<array{id:string, name:string}>
     */
    public function lawyers(?string $keep = null): array
    {
        return User::query()
            ->where(fn (Builder $q) => $q
                ->whereIn('users.id', User::query()->withPermission('hearings.addMinutes')->select('users.id'))
                ->when($keep, fn (Builder $k, string $id) => $k->orWhere('users.id', $id)))
            ->orderBy('users.name')
            ->get(['users.id', 'users.name'])
            ->map(fn (User $u) => ['id' => $u->id, 'name' => $u->name])
            ->all();
    }

    /** @return list<string> who may be made a sitting's attending lawyer */
    public function eligibleLawyerIds(): array
    {
        return User::query()->withPermission('hearings.addMinutes')->pluck('id')->all();
    }

    /**
     * «جدول المحامي في ذلك اليوم» — the lawyer's other sittings that day, not
     * cancelled, through the viewer's own `visibleTo()`. The page measures the
     * gap and flags another city itself. Null when the request does not name a
     * usable day and lawyer.
     *
     * @return list<array<string, mixed>>|null
     */
    public function dayLoad(mixed $date, mixed $lawyerId, ?string $except = null): ?array
    {
        if (! is_string($date) || preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $date, $m) !== 1
            || ! checkdate((int) $m[2], (int) $m[3], (int) $m[1])
            || ! is_string($lawyerId) || ! Str::isUuid($lawyerId)) {
            return null;
        }

        $day = CarbonImmutable::parse($date)->startOfDay();

        return Hearing::query()->visibleTo($this->user)
            ->when($this->user->permissionScope('hearings.view') === null, fn (Builder $q) => $q->whereRaw('1 = 0'))
            ->where('lawyer_id', $lawyerId)
            ->where('status', '!=', HearingStatus::Cancelled->value)
            ->where('scheduled_at', '>=', $day)
            ->where('scheduled_at', '<', $day->addDay())
            ->when($except, fn (Builder $q, string $id) => $q->where('id', '!=', $id))
            ->with(['legalCase:id,case_number,subject,lawyer_id', 'court:id,name,city'])
            ->orderBy('scheduled_at')
            ->get(['id', 'case_id', 'court_id', 'scheduled_at'])
            ->map(fn (Hearing $h) => [
                'id'     => $h->id,
                'time'   => $h->scheduled_at->format('H:i'),
                'number' => $h->legalCase?->case_number,
                'court'  => $h->court ? CaseDocket::courtName($h->court) : null,
                'city'   => $h->court?->city,
            ])
            ->all();
    }

    /**
     * The last sitting of each case that was not cancelled — one row per case.
     *
     * @param  list<string>  $ids
     * @return \Illuminate\Support\Collection<string, Hearing>
     */
    private function lastSittingFor(array $ids): \Illuminate\Support\Collection
    {
        return Hearing::query()->visibleTo($this->user)
            ->whereIn('case_id', $ids)
            ->where('status', '!=', HearingStatus::Cancelled->value)
            ->select(DB::raw('DISTINCT ON (hearings.case_id) hearings.id, hearings.case_id, hearings.scheduled_at, hearings.status'))
            ->orderBy('hearings.case_id')
            ->orderByDesc('hearings.scheduled_at')
            ->get()
            ->keyBy('case_id');
    }

    /**
     * The oldest sitting of each case still waiting for its minutes.
     *
     * @param  list<string>  $ids
     * @return \Illuminate\Support\Collection<string, Hearing>
     */
    private function missedFor(array $ids): \Illuminate\Support\Collection
    {
        return Hearing::query()->visibleTo($this->user)
            ->whereIn('case_id', $ids)
            ->where('status', HearingStatus::Scheduled->value)
            ->where('scheduled_at', '<', CarbonImmutable::now())
            ->select(DB::raw('DISTINCT ON (hearings.case_id) hearings.id, hearings.case_id, hearings.lawyer_id, hearings.scheduled_at, hearings.status'))
            ->orderBy('hearings.case_id')
            ->orderBy('hearings.scheduled_at')
            ->get()
            ->keyBy('case_id');
    }
}
