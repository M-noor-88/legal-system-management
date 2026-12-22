<?php

namespace App\Http\Controllers;

use App\Domain\Auth\Services\DeviceSessionService;
use App\Domain\Auth\Services\PortalAccountService;
use App\Domain\Clients\Services\ClientDirectory;
use App\Domain\Clients\Services\ClientFile;
use App\Enums\ClientStatus;
use App\Enums\SaudiCity;
use App\Models\Client;
use App\Models\LegalCase;
use App\Support\Auth\EmailAddress;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;
use Inertia\Response;

class ClientController extends Controller
{
    /** The fields that belong to one kind of client only (LIT-12). */
    private const COMPANY_ONLY = ['company_name', 'commercial_reg', 'tax_number', 'authorized_person'];

    private const INDIVIDUAL_ONLY = ['national_id'];

    public function index(Request $request): Response
    {
        $this->authorize('viewAny', Client::class);

        $directory = new ClientDirectory($request->user());
        $filters   = $directory->readFilters($request);

        // Closures: a filter change reloads `clients` and the counters only, so
        // the office-wide summary is not recomputed on every keystroke.
        return Inertia::render('Clients/Index', [
            'clients'        => fn () => $directory->rows($filters),
            'filters'        => $filters,
            'typeCounts'     => fn () => $directory->typeCounts($filters),
            'quickCounts'    => fn () => $directory->quickCounts($filters),
            'summary'        => fn () => $directory->summary(),
            'access'         => $directory->access(),
            'sorts'          => $directory->sorts(),
            'cities'         => SaudiCity::options(),
            'statuses'       => $this->statusOptions(),
            'perPageOptions' => ClientDirectory::PER_PAGE,
        ]);
    }

    public function create(Request $request): Response
    {
        $this->authorize('create', Client::class);

        return Inertia::render('Clients/Create', [
            'cities'      => SaudiCity::options(),
            // «حفظ وفتح قضية له» is offered only to a user who may open one.
            'canOpenCase' => $request->user()->can('create', LegalCase::class),
        ]);
    }

    public function store(Request $request, PortalAccountService $portal): RedirectResponse
    {
        $this->authorize('create', Client::class);

        EmailAddress::normaliseRequest($request);

        $data     = $this->normalise($request->validate($this->rules($request)));
        $password = Arr::pull($data, 'portal_password');

        // The portal password goes through the account service, which marks
        // it to be replaced at the client's first sign-in.
        $client = DB::transaction(function () use ($data, $password, $portal, $request) {
            $client = Client::create($data);

            if (filled($password)) {
                $portal->setByOffice($client, $password, $request->user());
            }

            return $client;
        });

        // «حفظ وفتح قضية له» — straight on to the case form with this client
        // chosen, for a user who may open one. Anyone else lands on the file.
        if ($request->input('then') === 'case' && $request->user()->can('create', LegalCase::class)) {
            return redirect()->to('/cases/create?client_id='.$client->id)
                ->with('success', 'تم إضافة العميل بنجاح — أكمل بيانات القضية');
        }

        return redirect()->route('clients.show', $client)
            ->with('success', 'تم إضافة العميل بنجاح');
    }

    public function show(Request $request, Client $client, DeviceSessionService $sessions): Response
    {
        $this->authorize('view', $client);

        $user = $request->user();
        $file = new ClientFile($user, $client);

        // Closures: a deferred tab's request asks for that tab only, and must not
        // recompute the overview it already has.
        $props = [
            'client'  => fn () => $file->identity(),
            'summary' => fn () => $file->summary(),
            'can'     => fn () => $file->abilities(),
        ];

        // Each tab is a deferred prop that exists only for a viewer who may see
        // it: no key at all otherwise, so nothing about it reaches the browser.
        if ($file->seesCases()) {
            $props['cases'] = Inertia::defer(fn () => $file->caseList());
        }

        if ($file->seesFinance()) {
            $props['finance'] = Inertia::defer(fn () => $file->financeTab(), 'tabs');
        }

        // IP addresses and device fingerprints — for the holders of the
        // permission that can act on them only (SEC-06).
        if ($user->hasPermission('clients.manageSessions')) {
            $props['sessions'] = Inertia::defer(fn () => $sessions->forOwner($client, null), 'tabs');
        }

        return Inertia::render('Clients/Show', $props);
    }

    public function edit(Client $client): Response
    {
        $this->authorize('update', $client);

        return Inertia::render('Clients/Edit', [
            'client' => $client,
            'cities' => SaudiCity::options(),
        ]);
    }

    public function update(Request $request, Client $client, PortalAccountService $portal): RedirectResponse
    {
        $this->authorize('update', $client);

        EmailAddress::normaliseRequest($request);

        $data     = $this->normalise($request->validate($this->rules($request, $client)));
        $password = Arr::pull($data, 'portal_password');

        DB::transaction(function () use ($client, $data, $password, $portal, $request) {
            $client->update($data);

            // A portal password the office set is a credential that changed:
            // every device the client used, "remember me" included, signs in
            // again with it, and the client replaces it at the next sign-in
            // (SEC-25) — the same rules as a staff account. A blank keeps the
            // current password.
            if (filled($password)) {
                $portal->setByOffice($client, $password, $request->user());
            }
        });

        return redirect()->route('clients.show', $client)
            ->with('success', 'تم تحديث بيانات العميل');
    }

    /* ── Internals ─────────────────────────────────────────────────────── */

    /**
     * One rule set for create and edit. The other kind's fields are EXCLUDED,
     * not merely optional: a value left behind by switching the type in the form
     * can neither fail validation invisibly nor be saved (LIT-12).
     *
     * @return array<string, mixed>
     */
    private function rules(Request $request, ?Client $client = null): array
    {
        return [
            'type'              => ['required', Rule::exists('lookups', 'key')->where('group', 'client_type')],
            'name'              => ['required', 'string', 'max:150'],
            'national_id'       => ['exclude_unless:type,individual', 'nullable', 'regex:/^[12]\d{9}$/', 'required_if:type,individual'],
            'company_name'      => ['exclude_unless:type,company', 'nullable', 'string', 'max:200', 'required_if:type,company'],
            'commercial_reg'    => ['exclude_unless:type,company', 'nullable', 'string', 'max:20'],
            'tax_number'        => ['exclude_unless:type,company', 'nullable', 'regex:/^\d{15}$/', 'required_if:type,company'],
            'authorized_person' => ['exclude_unless:type,company', 'nullable', 'string', 'max:150'],
            'phone'             => ['required', 'string', 'regex:/^\+?\d{9,15}$/'],
            'email'             => ['required', 'email', 'max:150', Rule::unique('clients', 'email')->ignore($client?->id)],
            'city'              => ['required', Rule::in(array_column(SaudiCity::cases(), 'value'))],
            'status'            => ['required', Rule::in(array_column(ClientStatus::cases(), 'value'))],
            'portal_active'     => ['boolean'],
            // Required on create when the portal is switched on; optional on edit,
            // where a blank keeps the existing password.
            'portal_password'   => [
                Rule::requiredIf($client === null && $request->boolean('portal_active')),
                'nullable', 'string', Password::defaults(), 'confirmed',
            ],
            'notes'             => ['nullable', 'string'],
        ];
    }

    /**
     * Clear the other kind's columns. The portal password is left under its
     * form name for the caller to hand to PortalAccountService — never
     * mass-assigned onto the record.
     *
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function normalise(array $data): array
    {
        $other = $data['type'] === 'company' ? self::INDIVIDUAL_ONLY : self::COMPANY_ONLY;

        foreach ($other as $field) {
            $data[$field] = null;
        }

        return $data;
    }

    /** @return list<array{value:string, name:string}> */
    private function statusOptions(): array
    {
        return array_map(
            fn (ClientStatus $s) => ['value' => $s->value, 'name' => $s->label()],
            ClientStatus::cases(),
        );
    }
}
