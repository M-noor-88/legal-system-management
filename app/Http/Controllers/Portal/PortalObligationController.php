<?php

namespace App\Http\Controllers\Portal;

use App\Enums\ObligationStatus;
use App\Http\Controllers\Controller;
use App\Models\Obligation;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;
use Inertia\Response;

/**
 * The company's own deadlines, as the company sees them — read only.
 *
 * ⭐ The confidentiality decision lives in ONE line here: the `select` list.
 *
 * An obligation carries `notes` (the office writing to itself about how to
 * handle a filing) and `responsible_user_id` (which of our people owns it) —
 * neither of which is the company's business. Rather than load the row and strip
 * them, the columns are never READ. That is strictly stronger: a later refactor
 * that returns the model raw, or adds a field to the payload, cannot leak an
 * attribute that was never fetched. Same doctrine as S5's `is_internal` filter
 * living in SQL rather than in a collection filter.
 *
 * There is no visibility flag on the obligation itself, deliberately. Unlike a
 * comment, an obligation has no internal counterpart — it is a fact about the
 * company's own licence, reply or meeting. A flag defaulting to hidden would
 * mean the company sees nothing until somebody remembers to publish each one,
 * which is the failure mode disguised as caution.
 */
class PortalObligationController extends Controller
{
    private const PER_PAGE = 15;

    /** Only two states matter to a company: still ahead of us, or dealt with. */
    private const TABS = ['upcoming', 'closed'];

    public function index(Request $request): Response
    {
        $client = Auth::guard('client')->user();
        $tab    = $this->tab($request->query('tab'));
        $live   = ObligationStatus::liveValues();

        $rows = $client->obligations()
            ->when($tab === 'upcoming', fn (Builder $q) => $q->whereIn('status', $live))
            ->when($tab === 'closed', fn (Builder $q) => $q->whereNotIn('status', $live))
            ->orderBy('due_date')
            ->paginate(self::PER_PAGE, [
                // The whole confidentiality contract, in one list.
                'id', 'client_id', 'advisory_contract_id', 'title', 'type',
                'due_date', 'status', 'recurrence',
            ])
            ->withQueryString()
            ->through(fn (Obligation $row) => [
                'id'         => $row->id,
                'title'      => $row->title,
                'type'       => $row->type,
                'due_date'   => $row->due_date?->toDateString(),
                'status'     => $row->status->value,
                'recurrence' => $row->recurrence->value,
            ]);

        return Inertia::render('Portal/Obligations/Index', [
            'obligations' => $rows,
            'tab'         => $tab,
            'tabCounts'   => $this->tabCounts(),
        ]);
    }

    /** @return array<string, int> */
    private function tabCounts(): array
    {
        $live = ObligationStatus::liveValues();

        $row = Auth::guard('client')->user()->obligations()
            ->selectRaw(
                'count(*) filter (where status in (?, ?)) as upcoming,'
                .' count(*) filter (where status not in (?, ?)) as closed',
                [...$live, ...$live],
            )
            ->first();

        return [
            'upcoming' => (int) $row->upcoming,
            'closed'   => (int) $row->closed,
        ];
    }

    private function tab(mixed $value): ?string
    {
        return is_string($value) && in_array($value, self::TABS, true) ? $value : null;
    }
}
