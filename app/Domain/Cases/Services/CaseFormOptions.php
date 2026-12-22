<?php

declare(strict_types=1);

namespace App\Domain\Cases\Services;

use App\Domain\Clients\Services\ClientDirectory;
use App\Enums\HearingStatus;
use App\Enums\SaudiCity;
use App\Models\Client;
use App\Models\Court;
use App\Models\Hearing;
use App\Models\LegalCase;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;

/**
 * What the one case form (create and edit) offers, computed for one user.
 *
 * The lawyer list is a permission, never a role name (LIT-11): every active
 * holder of `cases.update` — the same set the old role-name lists returned,
 * plus any role an administrator composes later. Workload figures beside each
 * name (open cases, sittings this week) are office-wide facts, so they ride
 * along only for a viewer whose own scope is office-wide.
 */
final class CaseFormOptions
{
    private readonly bool $caseCounts;

    private readonly bool $hearingCounts;

    public function __construct(private readonly User $user)
    {
        $this->caseCounts    = $user->permissionScope('cases.view') === 'all';
        $this->hearingCounts = $this->caseCounts && $user->permissionScope('hearings.view') === 'all';
    }

    /**
     * The client picker: every client, companies by their trade name, each with
     * what tells two similar names apart — city, registry or phone, open cases.
     *
     * @return list<array<string, mixed>>
     */
    public function clients(): array
    {
        $query = Client::query()
            ->select(['clients.id', 'clients.type', 'clients.name', 'clients.company_name', 'clients.city',
                'clients.commercial_reg', 'clients.phone', 'clients.status']);

        // The count of a client's open cases is a fact about CASES — through
        // visibleTo(), and only for a viewer who sees cases at all.
        if ($this->user->permissionScope('cases.view') !== null) {
            $query->selectSub(LegalCase::query()->visibleTo($this->user)
                ->whereColumn('legal_cases.client_id', 'clients.id')
                ->whereIn('legal_cases.status', array_map(fn ($s) => $s->value, CaseDocket::ACTIVE))
                ->selectRaw('count(*)'), 'active_cases');
        }

        return $query->orderByRaw(ClientDirectory::DISPLAY_NAME_SQL.' ASC')
            ->get()
            ->map(fn (Client $c) => $this->clientOption($c))
            ->all();
    }

    /** @return array<string, mixed> */
    public function clientOption(Client $c): array
    {
        $count = $c->getAttribute('active_cases');

        return [
            'id'          => $c->id,
            'name'        => CaseService::clientName($c),
            'type'        => $c->type,
            'city'        => SaudiCity::tryFrom((string) $c->city)?->label() ?? $c->city,
            'reg'         => $c->type === 'company' ? $c->commercial_reg : null,
            'phone'       => $c->phone,
            'status'      => $c->status instanceof \BackedEnum ? $c->status->value : (string) $c->status,
            'activeCases' => $count === null ? null : (int) $count,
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
     * The divisions already used at each court — suggestions for the division
     * field, keyed by court id.
     *
     * @return array<int, list<string>>
     */
    public function divisions(): array
    {
        return LegalCase::query()
            ->whereNotNull('court_division')
            ->where('court_division', '<>', '')
            ->select(['court_id', 'court_division'])
            ->distinct()
            ->orderBy('court_division')
            ->get()
            ->groupBy('court_id')
            ->map(fn ($rows) => $rows->pluck('court_division')->values()->all())
            ->all();
    }

    /**
     * The responsible-lawyer cards. `$keep` is the case's current lawyer on the
     * edit form — listed even if they no longer qualify, so saving an unrelated
     * change never silently reassigns the case.
     *
     * @return list<array<string, mixed>>
     */
    public function lawyers(?string $keep = null): array
    {
        $now = CarbonImmutable::now();

        $query = User::query()
            ->where(fn (Builder $q) => $q
                ->whereIn('users.id', User::query()->withPermission('cases.update')->select('users.id'))
                ->when($keep, fn (Builder $k, string $id) => $k->orWhere('users.id', $id)))
            ->select(['users.id', 'users.name']);

        if ($this->caseCounts) {
            $query->selectSub(LegalCase::query()
                ->whereColumn('legal_cases.lawyer_id', 'users.id')
                ->whereIn('legal_cases.status', array_map(fn ($s) => $s->value, CaseDocket::ACTIVE))
                ->selectRaw('count(*)'), 'active_cases');
        }

        if ($this->hearingCounts) {
            // The court week: Sunday to Saturday.
            $query->selectSub(Hearing::query()
                ->whereColumn('hearings.lawyer_id', 'users.id')
                ->where('hearings.status', HearingStatus::Scheduled->value)
                ->whereBetween('hearings.scheduled_at', [
                    $now->startOfWeek(CarbonImmutable::SUNDAY),
                    $now->endOfWeek(CarbonImmutable::SATURDAY),
                ])
                ->selectRaw('count(*)'), 'week_hearings');
        }

        return $query->orderBy('users.name')->get()->map(fn (User $u) => [
            'id'           => $u->id,
            'name'         => $u->name,
            'activeCases'  => $this->caseCounts ? (int) $u->getAttribute('active_cases') : null,
            'weekHearings' => $this->hearingCounts ? (int) $u->getAttribute('week_hearings') : null,
        ])->all();
    }

    /** @return list<string> who may be made a case's responsible lawyer */
    public function eligibleLawyerIds(): array
    {
        return User::query()->withPermission('cases.update')->pluck('id')->all();
    }
}
