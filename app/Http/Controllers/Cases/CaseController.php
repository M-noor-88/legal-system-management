<?php

namespace App\Http\Controllers\Cases;

use App\Domain\Cases\Services\CaseDocket;
use App\Domain\Cases\Services\CaseFile;
use App\Domain\Cases\Services\CaseFormOptions;
use App\Domain\Cases\Services\CaseService;
use App\Events\Cases\LawyerAssignedToCase;
use App\Http\Controllers\Controller;
use App\Models\Client;
use App\Models\Hearing;
use App\Models\LegalCase;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class CaseController extends Controller
{
    public function __construct(private CaseService $caseService) {}

    public function index(Request $request): Response
    {
        $this->authorize('viewAny', LegalCase::class);

        $docket  = new CaseDocket($request->user());
        $filters = $docket->readFilters($request);

        // Closures: a filter change reloads the rows and their counters only,
        // never the summary sentence or the option lists.
        return Inertia::render('Cases/Index', [
            'cases'          => fn () => $docket->rows($filters),
            'filters'        => $filters,
            'statusCounts'   => fn () => $docket->statusCounts($filters),
            'quickCounts'    => fn () => $docket->quickCounts($filters),
            'summary'        => fn () => $docket->summary(),
            'access'         => $docket->access(),
            'sorts'          => $docket->sorts(),
            'lawyers'        => fn () => $docket->lawyers(),
            'courts'         => fn () => $docket->courts(),
            // The name behind `?client_id=` (LIT-04), for the applied-filter chip.
            'clientName'     => fn () => $filters['client_id']
                ? (($c = Client::find($filters['client_id'])) ? CaseService::clientName($c) : null)
                : null,
            'perPageOptions' => CaseDocket::PER_PAGE,
        ]);
    }

    public function create(Request $request): Response
    {
        $this->authorize('create', LegalCase::class);

        $user    = $request->user();
        $options = new CaseFormOptions($user);
        $clients = $options->clients();

        // `?client_id=` from the client file pre-selects the client — still
        // changeable, and honoured only when it names a real client (LIT-04).
        $prefill = $request->query('client_id');

        return Inertia::render('Cases/Create', [
            'prefill'   => ['client_id' => is_string($prefill) && in_array($prefill, array_column($clients, 'id'), true) ? $prefill : ''],
            'clients'   => $clients,
            'courts'    => $options->courts(),
            'divisions' => $options->divisions(),
            'lawyers'   => $options->lawyers(),
            'can'       => [
                'createClient'    => $user->can('create', Client::class),
                'scheduleHearing' => $user->can('create', Hearing::class),
            ],
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $this->authorize('create', LegalCase::class);

        $data = $request->validate($this->rules($request));

        $case = $this->caseService->open($data);

        $lawyer = User::find($case->lawyer_id);
        if ($lawyer) {
            event(new LawyerAssignedToCase($case, $lawyer));
        }

        // «فتح وجدولة أول جلسة» — straight on to the hearing form with this case
        // chosen, for a user who may schedule one. Anyone else lands on the file.
        if ($request->input('then') === 'hearing' && $request->user()->can('create', Hearing::class)) {
            return redirect()->to('/hearings/create?case_id='.$case->id)
                ->with('success', "تم فتح القضية {$case->case_number} — أكمل بيانات أول جلسة");
        }

        return redirect()->route('cases.show', $case)
            ->with('success', "تم فتح القضية {$case->case_number} بنجاح");
    }

    public function show(Request $request, LegalCase $case): Response
    {
        $this->authorize('view', $case);

        $user = $request->user();
        $file = new CaseFile($user, $case);

        // Closures, memoised inside CaseFile: the full visit loads each record
        // kind once, and the deferred log's own request recomputes nothing else.
        $props = [
            'case'       => fn () => $file->identity(),
            'summary'    => fn () => $file->summary(),
            'can'        => fn () => $file->abilities(),
            'parties'    => fn () => $file->parties(),
            'notes'      => fn () => $file->notes(),
            'team'       => fn () => $file->team(),
            'activities' => Inertia::defer(fn () => $file->log(), 'audit'),
        ];

        // A tab exists only for a viewer who may see its records: no key at all
        // otherwise, so nothing about them reaches the browser.
        if ($file->seesHearings()) {
            $props['hearings'] = fn () => $file->hearings();
        }
        if ($file->seesTasks()) {
            $props['tasks'] = fn () => $file->tasks();
        }
        if ($file->seesDocuments()) {
            $props['documents'] = fn () => $file->documents();
        }
        if ($file->seesFinance()) {
            $props['fees'] = fn () => $file->fees();
        }
        if ($user->can('manageTeam', $case)) {
            $props['teamCandidates'] = fn () => $file->teamCandidates();
        }
        // The close dialog says how many sittings closing will cancel — the
        // same query CaseService::close runs, so the number cannot disagree.
        // Null for a viewer who may not close it. A closure as a whole, so the
        // deferred log's partial reload pays for neither the policy nor the count.
        $props['upcomingHearings'] = fn () => $case->isOpen() && $user->can('close', $case)
            ? CaseService::upcomingHearings($case)->count()
            : null;

        return Inertia::render('Cases/Show', $props);
    }

    public function edit(Request $request, LegalCase $case): Response|RedirectResponse
    {
        $this->authorize('update', $case);

        if (! $case->isOpen()) {
            return redirect()->route('cases.show', $case)
                ->with('error', 'القضية مغلقة ولا تقبل أي تعديل.');
        }

        $options = new CaseFormOptions($request->user());
        $case->loadMissing('client:id,type,name,company_name,city,commercial_reg,phone,status');

        return Inertia::render('Cases/Edit', [
            'case'      => [
                'id'                => $case->id,
                'number'            => $case->case_number,
                'client'            => $case->client ? $options->clientOption($case->client) : null,
                'lawyer_id'         => $case->lawyer_id,
                'court_id'          => $case->court_id,
                'court_division'    => $case->court_division,
                'subject'           => $case->subject,
                'type'              => $case->type,
                'client_role'       => $case->client_role,
                'najiz_case_number' => $case->najiz_case_number,
                'najiz_url'         => $case->najiz_url,
                'description'       => $case->description,
                'filed_at'          => $case->filed_at?->format('Y-m-d'),
            ],
            'courts'    => $options->courts(),
            'divisions' => $options->divisions(),
            'lawyers'   => $options->lawyers($case->lawyer_id),
        ]);
    }

    public function update(Request $request, LegalCase $case): RedirectResponse
    {
        $this->authorize('update', $case);

        // A closed case is read-only (re-checked on the locked row in the service).
        $case->assertOpen();

        $data = $request->validate([
            ...$this->rules($request, $case),
            'transfer_open_work' => ['sometimes', 'boolean'],
        ]);

        // A lawyer change carries the upcoming sittings and open tasks unless
        // the form says otherwise (CaseService::update).
        $transfer = $request->boolean('transfer_open_work', true);
        unset($data['transfer_open_work']);

        $this->caseService->update($case, $data, $transfer);

        return redirect()->route('cases.show', $case)
            ->with('success', 'تم تحديث بيانات القضية');
    }

    public function close(Request $request, LegalCase $case): RedirectResponse
    {
        $this->authorize('close', $case);

        $data = $request->validate([
            'outcome' => ['required', 'in:won,lost,settled'],
            'note'    => ['nullable', 'string', 'max:2000'],
        ]);

        // Refuses a case that is already closed (DATA-16), and cancels the
        // sittings still ahead.
        $cancelled = $this->caseService->close($case, $data);

        return redirect()->route('cases.show', $case)
            ->with('success', $cancelled > 0 ? "تم إغلاق القضية وأُلغيت {$cancelled} من جلساتها القادمة" : 'تم إغلاق القضية');
    }

    /* ── Internals ─────────────────────────────────────────────────────── */

    /**
     * One rule set for create and edit. On edit the client is fixed and the
     * parties are managed from the file, so neither is accepted there.
     *
     * The responsible lawyer must be an active holder of `cases.update` (the
     * same set the form offers) — or, on edit, the case's current lawyer.
     *
     * @return array<string, mixed>
     */
    private function rules(Request $request, ?LegalCase $case = null): array
    {
        $eligible = (new CaseFormOptions($request->user()))->eligibleLawyerIds();
        if ($case) {
            $eligible[] = $case->lawyer_id;
        }

        return [
            ...($case ? [] : ['client_id' => ['required', 'uuid', 'exists:clients,id']]),
            'lawyer_id'         => ['required', 'uuid', Rule::in($eligible)],
            'court_id'          => ['required', 'integer', 'exists:courts,id'],
            'court_division'    => ['nullable', 'string', 'max:100'],
            // The column is varchar(300): anything longer was a 500 (DATA-06).
            'subject'           => ['required', 'string', 'max:300'],
            'type'              => ['required', Rule::exists('lookups', 'key')->where('group', 'case_type')],
            'client_role'       => ['required', Rule::exists('lookups', 'key')->where('group', 'client_role')],
            'najiz_case_number' => ['nullable', 'string', 'max:50'],
            // Najiz is served over https only — no data:, javascript: or plain http.
            'najiz_url'         => ['nullable', 'url:https', 'max:500'],
            'description'       => ['nullable', 'string'],
            'filed_at'          => ['nullable', 'date'],
            ...($case ? [] : [
                // The opponent becomes a party (CaseService::open), never a column.
                'opponent_name'        => ['nullable', 'string', 'max:150'],
                'opponent_type'        => ['nullable', Rule::exists('lookups', 'key')->where('group', 'party_type')],
                'opponent_lawyer_name' => ['nullable', 'string', 'max:150'],
                'opponent_phone'       => ['nullable', 'string', 'digits:10'],
            ]),
        ];
    }
}
