<?php

namespace App\Http\Controllers\Finance;

use App\Domain\Cases\Services\CaseService;
use App\Domain\Finance\Services\FeeContractService;
use App\Enums\CaseStatus;
use App\Enums\ContractStatus;
use App\Http\Controllers\Controller;
use App\Jobs\SendContractToClientJob;
use App\Models\Client;
use App\Models\FeeContract;
use App\Models\LegalCase;
use App\Models\User;
use App\Rules\BelongsToClient;
use App\Support\Database\Search;
use App\Support\Http\ListFilters;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class FeeContractController extends Controller
{
    public function __construct(private FeeContractService $service) {}

    public function index(Request $request): Response
    {
        $this->authorize('viewAny', FeeContract::class);

        $contracts = FeeContract::query()
            ->visibleTo($request->user())
            ->with(['client:id,name,type', 'case:id,case_number,subject'])
            ->withSum('installments as total_billable', 'total_amount')
            // One grouped condition (DATA-08): ungrouped, the OR dropped the
            // status and type filters. A company is found by its trade name too.
            ->when(ListFilters::text($request->query('search')), fn ($q, $s) => $q->where(fn ($w) => $w
                ->where('contract_number', 'ilike', Search::contains($s))
                ->orWhereHas('client', fn ($c) => Search::any($c, ['name', 'company_name'], $s))
            ))
            ->when(ListFilters::text($request->query('status'), 30), fn ($q, $status) => $q->where('status', $status))
            ->when(ListFilters::text($request->query('type'), 30),   fn ($q, $type)   => $q->where('type', $type))
            ->orderByDesc('created_at')
            ->paginate(15)
            ->withQueryString();

        return Inertia::render('Finance/Contracts/Index', [
            'contracts' => $contracts,
            'filters'   => $request->only('search', 'status', 'type'),
            'statuses'  => ContractStatus::options(),
            'canCreate' => $request->user()->can('create', FeeContract::class),
        ]);
    }

    /**
     * The client is picked with a server-searched Combobox (GET /options/clients);
     * only the chosen client's open cases are shipped — `?client_id=` is how the
     * page asks for them (a partial reload of `cases`).
     */
    public function create(Request $request): Response
    {
        $this->authorize('create', FeeContract::class);

        $client = ($id = ListFilters::uuid($request->query('client_id')))
            ? Client::find($id, ['id', 'type', 'name', 'company_name'])
            : null;

        return Inertia::render('Finance/Contracts/Create', [
            'client' => $client ? $this->clientOption($client) : null,
            'cases'  => fn () => $client ? $this->openCasesOf($client->id, $request->user()) : [],
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $this->authorize('create', FeeContract::class);

        $data = $this->validateContract($request, (string) $request->input('client_id'));

        $contract = $this->service->create($data);

        // Notify the client to review/approve the new contract (portal — Sprint 8).
        SendContractToClientJob::dispatch($contract);

        return redirect()->route('finance.contracts.show', $contract)
            ->with('success', "تم إنشاء عقد الأتعاب {$contract->contract_number} بنجاح");
    }

    public function show(Request $request, FeeContract $contract): Response
    {
        $this->authorize('view', $contract);

        $contract->load([
            'client',
            'case:id,case_number,subject',
            'installments',
            'approver:id,name',
        ]);

        $user = $request->user();

        return Inertia::render('Finance/Contracts/Show', [
            'contract' => $contract,
            'can'      => [
                'update'  => $user->can('update', $contract),
                'approve' => $user->can('approve', $contract),
                'reject'  => $user->can('reject', $contract),
                'cancel'  => $user->can('cancel', $contract),
            ],
        ]);
    }

    public function edit(Request $request, FeeContract $contract): Response|RedirectResponse
    {
        $this->authorize('update', $contract);

        if ($contract->status !== ContractStatus::PendingApproval) {
            return redirect()->route('finance.contracts.show', $contract)
                ->with('error', 'لا يمكن تعديل العقد بعد اعتماده أو تغيير حالته');
        }

        $client = $contract->client()->first(['id', 'type', 'name', 'company_name']);

        return Inertia::render('Finance/Contracts/Edit', [
            'contract' => $contract->load('case:id,case_number,subject'),
            'client'   => $client ? $this->clientOption($client) : null,
            'cases'    => $this->openCasesOf($contract->client_id, $request->user(), $contract->case_id),
        ]);
    }

    public function update(Request $request, FeeContract $contract): RedirectResponse
    {
        $this->authorize('update', $contract);

        if ($contract->status !== ContractStatus::PendingApproval) {
            return redirect()->route('finance.contracts.show', $contract)
                ->with('error', 'لا يمكن تعديل العقد بعد اعتماده أو تغيير حالته');
        }

        $data = $this->validateContract($request, $contract->client_id, withClient: false);

        $this->service->update($contract, $data);

        return redirect()->route('finance.contracts.show', $contract)
            ->with('success', 'تم تحديث عقد الأتعاب');
    }

    /** The office records the client's agreement — attributed to the staff member, not to the client. */
    public function approve(Request $request, FeeContract $contract): RedirectResponse
    {
        $this->authorize('approve', $contract);

        $this->service->approveByOffice($contract, $request->user());

        return redirect()->route('finance.contracts.show', $contract)
            ->with('success', 'تم اعتماد العقد — أصبح سارياً ويمكن إصدار الفواتير');
    }

    public function reject(Request $request, FeeContract $contract): RedirectResponse
    {
        $this->authorize('reject', $contract);

        $data = $request->validate([
            'rejection_reason' => ['required', 'string', 'min:3', 'max:1000'],
        ]);

        $this->service->reject($contract, $data['rejection_reason'], $request->user());

        return redirect()->route('finance.contracts.show', $contract)
            ->with('success', 'تم تسجيل رفض العقد');
    }

    public function cancel(Request $request, FeeContract $contract): RedirectResponse
    {
        $this->authorize('cancel', $contract);

        $this->service->cancel($contract, $request->user());

        return redirect()->route('finance.contracts.show', $contract)
            ->with('success', 'تم إلغاء العقد');
    }

    private function validateContract(Request $request, string $clientId, bool $withClient = true): array
    {
        $rules = [
            'case_id'            => ['nullable', 'uuid', new BelongsToClient('legal_cases', $clientId)],
            'type'               => ['required', Rule::exists('lookups', 'key')->where('group', 'contract_type')],
            'amount'             => ['required', 'numeric', 'min:0.01', 'max:99999999.99'],
            'tax_inclusive'      => ['required', 'boolean'],
            'installments_count' => ['required', 'integer', 'min:1', 'max:24'],
            'terms'              => ['nullable', 'string', 'max:5000'],
        ];

        if ($withClient) {
            $rules['client_id'] = ['required', 'uuid', 'exists:clients,id'];
        }

        return $request->validate($rules);
    }

    /** @return array{id: string, name: string, type: string} */
    private function clientOption(Client $client): array
    {
        return [
            'id'   => $client->id,
            'name' => CaseService::clientName($client),
            'type' => (string) $client->type,
        ];
    }

    /**
     * One client's open cases the user may see — bounded by the client, never
     * the whole office. A case already linked (edit) is kept even if closed.
     *
     * @return list<array{id: string, case_number: string, subject: string, client_id: string}>
     */
    private function openCasesOf(string $clientId, User $user, ?string $keep = null): array
    {
        return LegalCase::query()
            ->visibleTo($user)
            ->where('client_id', $clientId)
            ->where(fn ($q) => $q
                ->where('status', '!=', CaseStatus::Closed->value)
                ->when($keep, fn ($w) => $w->orWhere('id', $keep)))
            ->orderBy('case_number')
            ->get(['id', 'case_number', 'subject', 'client_id'])
            ->map(fn (LegalCase $c) => [
                'id'          => $c->id,
                'case_number' => $c->case_number,
                'subject'     => $c->subject,
                'client_id'   => $c->client_id,
            ])
            ->all();
    }
}
