<?php

namespace App\Http\Controllers\Portal;

use App\Domain\Advisory\Services\AdvisoryContractService;
use App\Enums\AdvisoryContractStage;
use App\Http\Controllers\Controller;
use App\Models\AdvisoryContract;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * The company's own contracts, as the company sees them — read only.
 *
 * Route path is `/portal/company-contracts`, NOT `/portal/contracts`: that path
 * already means the firm's FEE agreement with this client. Two different
 * documents, and the portal navigation highlights by `startsWith`, so reusing
 * the prefix would light up both items at once (D-16 draws the same line on the
 * office side).
 *
 * Archived contracts are withheld. «مؤرشف» is an internal filing decision and
 * says nothing the company can act on; showing it invites the question "why did
 * you archive our contract?" for no operational gain.
 */
class PortalCompanyContractController extends Controller
{
    /** Page size — matching the portal's requests list (S5). */
    private const PER_PAGE = 15;

    public function index(Request $request): Response
    {
        $client = Auth::guard('client')->user();

        $rows = $client->advisoryContracts()
            ->where('stage', '!=', AdvisoryContractStage::Archived->value)
            ->orderByRaw('end_date is null, end_date asc')
            ->orderByDesc('created_at')
            ->paginate(self::PER_PAGE)
            ->withQueryString()
            ->through(fn (AdvisoryContract $row) => [
                'id'              => $row->id,
                'contract_number' => $row->contract_number,
                'title'           => $row->title,
                'type'            => $row->type,
                'counterparty'    => $row->counterparty,
                'stage'           => $row->stage->value,
                'start_date'      => $row->start_date?->toDateString(),
                'end_date'        => $row->end_date?->toDateString(),
                'renewal_date'    => $row->renewal_date?->toDateString(),
                // A shaped payload, so `file_path` cannot cross the wire even by
                // accident — the disk has no public URL and shipping the path
                // would only invite somebody to try building one.
                'file'            => AdvisoryContractService::filePayload(
                    $row,
                    route('portal.company-contracts.download', $row),
                ),
            ]);

        return Inertia::render('Portal/CompanyContracts/Index', [
            'contracts' => $rows,
        ]);
    }

    public function download(Request $request, AdvisoryContract $contract): StreamedResponse
    {
        $this->ensureOwner($contract);

        // The list withholds archived contracts; a download by id must not be
        // the side door around it. 404, like everything else the portal hides.
        abort_if($contract->stage === AdvisoryContractStage::Archived, 404);

        abort_if($contract->file_path === null, 404);

        // 'throw' => false on this disk means a missing file would otherwise
        // stream an empty 200 that reads as a corrupt download.
        abort_unless(
            Storage::disk(AdvisoryContractService::DISK)->exists($contract->file_path),
            404,
        );

        return Storage::disk(AdvisoryContractService::DISK)
            ->download($contract->file_path, $contract->file_name ?? 'contract');
    }

    /**
     * 404, never 403 — the same rule the rest of the portal follows. Telling one
     * company that another company's contract exists but is forbidden is itself
     * a disclosure.
     */
    private function ensureOwner(AdvisoryContract $contract): void
    {
        abort_unless($contract->client_id === Auth::guard('client')->id(), 404);
    }
}
