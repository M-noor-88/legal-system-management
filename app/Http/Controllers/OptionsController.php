<?php

namespace App\Http\Controllers;

use App\Domain\Cases\Services\CaseService;
use App\Enums\CaseStatus;
use App\Enums\LegalRequestStatus;
use App\Models\Client;
use App\Models\LegalCase;
use App\Models\LegalRequest;
use App\Support\Database\Search;
use App\Support\Features;
use App\Support\Http\ListFilters;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Picker options searched on the server (PERF-02 foundation, roadmap R0).
 *
 * Forms used to ship EVERY client / open case / request to the browser so a
 * Combobox could filter them locally — a payload that grows with the office.
 * This answers one search at a time, at most LIMIT rows, through the same
 * visibility scope as the list screen: a picker never offers what its user
 * could not open.
 *
 *   GET /options/clients?q=…
 *   GET /options/cases?q=…&open=1
 *   GET /options/requests?q=…&open=1      (advisory module only)
 *
 * The shape is the Combobox's ComboOption: {value, label, sub}.
 */
class OptionsController extends Controller
{
    public const LIMIT = 20;

    public function __invoke(Request $request, string $type): JsonResponse
    {
        $term = ListFilters::text($request->query('q'), 100);
        $open = ListFilters::boolean($request->query('open')) === true;

        $options = match ($type) {
            'clients'  => $this->clients($request, $term),
            'cases'    => $this->cases($request, $term, $open),
            'requests' => $this->requests($request, $term, $open),
            default    => abort(404),
        };

        return response()->json(['data' => $options]);
    }

    /** @return list<array{value: string, label: string, sub: ?string}> */
    private function clients(Request $request, ?string $term): array
    {
        abort_unless($request->user()->hasPermission('clients.viewAny'), 403);

        return Search::any(Client::query(), ['name', 'company_name', 'phone', 'commercial_reg', 'national_id'], $term)
            ->orderByRaw('coalesce(company_name, name)')
            ->limit(self::LIMIT)
            ->get(['id', 'type', 'name', 'company_name', 'phone'])
            ->map(fn (Client $c) => [
                'value' => $c->id,
                'label' => CaseService::clientName($c),
                'sub'   => $c->phone,
            ])
            ->all();
    }

    /** @return list<array{value: string, label: string, sub: ?string}> */
    private function cases(Request $request, ?string $term, bool $open): array
    {
        return LegalCase::query()
            ->visibleTo($request->user())
            ->when($open, fn (Builder $q) => $q->where('status', '!=', CaseStatus::Closed->value))
            ->when($term, fn (Builder $q, string $t) => $q->where(fn (Builder $w) => $w
                ->where('case_number', 'ilike', Search::contains($t))
                ->orWhere('subject', 'ilike', Search::contains($t))
                ->orWhereHas('client', fn ($c) => Search::any($c, ['name', 'company_name'], $t))))
            ->with('client:id,type,name,company_name')
            ->latest()
            ->limit(self::LIMIT)
            ->get(['id', 'case_number', 'subject', 'client_id'])
            ->map(fn (LegalCase $c) => [
                'value' => $c->id,
                'label' => "{$c->case_number} — {$c->subject}",
                'sub'   => $c->client ? CaseService::clientName($c->client) : null,
            ])
            ->all();
    }

    /** @return list<array{value: string, label: string, sub: ?string}> */
    private function requests(Request $request, ?string $term, bool $open): array
    {
        abort_unless(Features::enabled('advisory'), 404);

        $final = array_map(
            fn (LegalRequestStatus $s) => $s->value,
            array_filter(LegalRequestStatus::cases(), fn (LegalRequestStatus $s) => $s->isFinal()),
        );

        return LegalRequest::query()
            ->visibleTo($request->user())
            ->when($open, fn (Builder $q) => $q->whereNotIn('status', $final))
            ->when($term, fn (Builder $q, string $t) => $q->where(fn (Builder $w) => $w
                ->where('request_number', 'ilike', Search::contains($t))
                ->orWhere('subject', 'ilike', Search::contains($t))))
            ->with('client:id,type,name,company_name')
            ->latest()
            ->limit(self::LIMIT)
            ->get(['id', 'request_number', 'subject', 'client_id'])
            ->map(fn (LegalRequest $r) => [
                'value' => $r->id,
                'label' => "{$r->request_number} — {$r->subject}",
                'sub'   => $r->client ? CaseService::clientName($r->client) : null,
            ])
            ->all();
    }
}
