<?php

namespace App\Http\Controllers\Portal;

use App\Domain\Finance\Services\FeeContractService;
use App\Http\Controllers\Controller;
use App\Models\FeeContract;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;
use Inertia\Response;

class PortalContractController extends Controller
{
    public function __construct(private FeeContractService $service) {}

    public function index(): Response
    {
        $client = Auth::guard('client')->user();

        $contracts = $client->contracts()
            ->with('case:id,case_number,subject')
            ->withSum('installments as total_billable', 'total_amount')
            ->orderByDesc('created_at')
            ->get()
            // Which staff member recorded an approval is the office's business.
            ->each->makeHidden('approved_by');

        return Inertia::render('Portal/Contracts/Index', [
            'contracts' => $contracts,
        ]);
    }

    public function show(FeeContract $contract): Response
    {
        $this->ensureOwner($contract);

        $contract->load(['case:id,case_number,subject', 'installments'])->makeHidden('approved_by');

        return Inertia::render('Portal/Contracts/Show', [
            'contract' => $contract,
        ]);
    }

    /** Gap #1 — the client approves the contract from the portal. */
    public function approve(FeeContract $contract): RedirectResponse
    {
        $this->ensureOwner($contract);

        // The status is checked by the service, on the locked row.
        $this->service->approveFromPortal($contract, Auth::guard('client')->user());

        return redirect()->route('portal.contracts.show', $contract)
            ->with('success', 'تم اعتماد العقد بنجاح — شكراً لك');
    }

    /** Gap #1 + #4 — the client rejects with a reason; the accountant is notified. */
    public function reject(Request $request, FeeContract $contract): RedirectResponse
    {
        $this->ensureOwner($contract);

        $data = $request->validate([
            'rejection_reason' => ['required', 'string', 'min:3', 'max:1000'],
        ]);

        $this->service->reject($contract, $data['rejection_reason'], Auth::guard('client')->user());

        return redirect()->route('portal.contracts.show', $contract)
            ->with('success', 'تم تسجيل رفضك للعقد وإبلاغ المكتب');
    }

    private function ensureOwner(FeeContract $contract): void
    {
        abort_unless($contract->client_id === Auth::guard('client')->id(), 404);
    }
}
