<?php

namespace App\Http\Controllers;

use App\Enums\AdvisoryContractStage;
use App\Enums\CaseOutcome;
use App\Enums\CaseStatus;
use App\Enums\ContractStatus;
use App\Enums\HearingStatus;
use App\Enums\InstallmentStatus;
use App\Enums\InvoiceStatus;
use App\Enums\LegalRequestStatus;
use App\Enums\ObligationStatus;
use App\Enums\TaskStatus;
use App\Models\AdvisoryContract;
use App\Models\Client;
use App\Models\Document;
use App\Models\FeeContract;
use App\Models\Hearing;
use App\Models\Invoice;
use App\Models\LegalCase;
use App\Models\LegalRequest;
use App\Models\Lookup;
use App\Models\Obligation;
use App\Models\OfficeSetting;
use App\Models\Receipt;
use App\Models\Role;
use App\Models\Task;
use App\Models\User;
use App\Support\Demo\DemoAccounts;
use App\Support\Features;
use Illuminate\Contracts\View\View;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;

/**
 * The public system guide (/guide) — what a presenter opens next to the system
 * when showing it to a firm.
 *
 * Everything that can be read from the system IS read from it, so the page
 * cannot drift from the product it describes:
 *
 *  - role names, descriptions and the access matrix come from `roles` and
 *    `role_permission` — an admin who re-composes a role changes the guide too;
 *  - status names come from the enums' own label();
 *  - the advisory module appears only where it is switched on — a module the
 *    office did not buy does not announce itself here either.
 *
 * 🔴 It is public, so it reveals data ONLY when the demo dataset is loaded —
 * a demo account still opening with the demo password: credentials of those
 * accounts alone, counts, examples from the demo's own portal clients, and the
 * office's name, roles, matrix and lists. A firm's real database prints none
 * of them, and the page is off unless DEMO_GUIDE=true (SEC-17).
 */
class GuideController extends Controller
{
    /**
     * The modules of the access matrix: the permission that grants SEEING the
     * module, and those that make it more than read-only.
     */
    private const MODULES = [
        'clients'   => ['label' => 'العملاء',            'view' => 'clients.view',          'manage' => ['clients.create', 'clients.update']],
        'cases'     => ['label' => 'القضايا',            'view' => 'cases.view',            'manage' => ['cases.create', 'cases.update', 'cases.close']],
        'hearings'  => ['label' => 'الجلسات',            'view' => 'hearings.view',         'manage' => ['hearings.create', 'hearings.update', 'hearings.addMinutes']],
        'tasks'     => ['label' => 'المهام',             'view' => 'tasks.view',            'manage' => ['tasks.create', 'tasks.update', 'tasks.delete']],
        'documents' => ['label' => 'المستندات',          'view' => 'documents.view',        'manage' => ['documents.create', 'documents.toggleShare']],
        'finance'   => ['label' => 'المالية',            'view' => 'finance.invoices.view', 'manage' => ['finance.contracts.create', 'finance.invoices.create', 'finance.invoices.registerReceipt']],
        'advisory'  => ['label' => 'الإدارة القانونية',  'view' => 'advisory.requests.view', 'manage' => ['advisory.requests.create', 'advisory.requests.assign', 'advisory.requests.approve', 'advisory.contracts.manage', 'advisory.obligations.manage']],
        // Either report key opens a report; holding one of two is «جزئي».
        'reports'   => ['label' => 'التقارير',           'view' => ['reports.financial', 'reports.management'], 'manage' => ['reports.financial', 'reports.management']],
        'system'    => ['label' => 'إدارة النظام',       'view' => 'users.create',          'manage' => ['roles.manage', 'lookups.manage', 'settings.audit']],
    ];

    /**
     * Finer than MODULES: one entry per screen the page describes, so «متاح لـ»
     * under each card is that screen's own rule — company contracts and the
     * advisory report are NOT open to everyone who can see a legal request.
     */
    private const AREAS = [
        'clients'              => ['view' => 'clients.view',                     'manage' => ['clients.create', 'clients.update']],
        'cases'                => ['view' => 'cases.view',                       'manage' => ['cases.create', 'cases.update', 'cases.close']],
        'hearings'             => ['view' => 'hearings.view',                    'manage' => ['hearings.create', 'hearings.update', 'hearings.addMinutes']],
        'tasks'                => ['view' => 'tasks.view',                       'manage' => ['tasks.create', 'tasks.update', 'tasks.delete']],
        'documents'            => ['view' => 'documents.view',                   'manage' => ['documents.create', 'documents.toggleShare']],
        'advisory.companies'   => ['view' => 'advisory.companies.view',          'manage' => ['advisory.companies.manage']],
        'advisory.requests'    => ['view' => 'advisory.requests.view',           'manage' => ['advisory.requests.create', 'advisory.requests.update', 'advisory.requests.assign', 'advisory.requests.approve']],
        'advisory.contracts'   => ['view' => 'advisory.contracts.view',          'manage' => ['advisory.contracts.manage']],
        'advisory.obligations' => ['view' => 'advisory.obligations.view',        'manage' => ['advisory.obligations.manage']],
        'advisory.reports'     => ['view' => 'advisory.reports',                 'manage' => []],
        'finance.contracts'    => ['view' => 'finance.contracts.view',           'manage' => ['finance.contracts.create', 'finance.contracts.approve', 'finance.contracts.cancel']],
        'finance.invoices'     => ['view' => 'finance.invoices.view',            'manage' => ['finance.invoices.create', 'finance.invoices.cancel']],
        'finance.receipts'     => ['view' => 'finance.invoices.registerReceipt', 'manage' => []],
        'reports'              => ['view' => ['reports.financial', 'reports.management'], 'manage' => ['reports.financial', 'reports.management']],
        'users'                => ['view' => 'users.create',                     'manage' => ['users.update', 'users.toggleActive', 'roles.manage']],
        'lookups'              => ['view' => 'lookups.manage',                   'manage' => []],
        'settings'             => ['view' => 'settings.office',                  'manage' => []],
        'audit'                => ['view' => 'settings.audit',                   'manage' => []],
    ];

    public function __invoke(): View
    {
        // SEC-17 — off unless the deployment sets DEMO_GUIDE=true. Never comment
        // this out: the page is public and unauthenticated.
        abort_unless(config('demo.guide'), 404);

        $advisory = Features::enabled('advisory');

        // "The demo is loaded" means a demo account still OPENS with the demo
        // password — not merely that its e-mail exists (SEC-17). An office that
        // loaded the demo and then changed the passwords is a real office now,
        // and the page treats it as one.
        $staff      = $this->staffAccounts();
        $demoLoaded = $staff !== [];

        return view('guide', [
            // The office's own name, roles, matrix and lists are ITS data —
            // printed only beside the demo that produced them.
            'office'     => $demoLoaded ? (OfficeSetting::current()?->office_name ?? 'نظام إدارة القضايا') : 'نظام إدارة القضايا',
            'advisory'   => $advisory,
            'demoLoaded' => $demoLoaded,
            'staff'      => $staff,
            'portal'     => $demoLoaded ? $this->portalAccounts() : [],
            'passwords'  => ['staff' => DemoAccounts::STAFF_PASSWORD, 'client' => DemoAccounts::CLIENT_PASSWORD],
            'modules'    => $this->modules($advisory),
            'roles'      => $demoLoaded ? $this->roles($advisory) : [],
            'counts'     => $demoLoaded ? $this->counts($advisory) : [],
            'examples'   => $demoLoaded ? $this->examples($advisory) : [],
            'labels'     => $this->labels(),
            'lists'      => $demoLoaded ? $this->lists($advisory) : [],
        ]);
    }

    /**
     * Does the demo password still open this account? Answered by bcrypt,
     * which is deliberately slow — seven accounts would cost ~2s on every
     * visit — so the answer is cached under the STORED hash: a changed
     * password is a new hash, a new key, and a fresh answer, with nothing to
     * invalidate by hand.
     */
    private function stillOpens(?string $hash, string $password): bool
    {
        if ($hash === null || $hash === '') {
            return false;
        }

        return Cache::remember(
            'guide.credential.'.sha1($hash.'|'.$password),
            now()->addDay(),
            fn () => Hash::check($password, $hash),
        );
    }

    /**
     * The office's own master-data vocabularies, as the forms offer them —
     * admin-editable, so read rather than restated.
     *
     * @return array<string, list<string>>
     */
    private function lists(bool $advisory): array
    {
        $groups = ['case_type', 'hearing_type', 'contract_type', 'payment_method'];

        if ($advisory) {
            array_push($groups, 'legal_request_type', 'advisory_contract_type', 'obligation_type');
        }

        return Lookup::whereIn('group', $groups)
            ->where('is_active', true)
            ->orderBy('sort_order')
            ->get(['group', 'label'])
            ->groupBy('group')
            ->map(fn ($rows) => $rows->pluck('label')->all())
            ->all();
    }

    /* ── Accounts ──────────────────────────────────────────────────────── */

    /** @return list<array<string, mixed>> */
    private function staffAccounts(): array
    {
        $users = User::whereIn('email', array_column(DemoAccounts::staff(), 'email'))->get()->keyBy('email');
        $roles = Role::whereIn('key', $users->pluck('role'))->get()->keyBy('key');

        $accounts = [];
        foreach (DemoAccounts::staff() as $key => $account) {
            $user = $users[$account['email']] ?? null;

            if ($user === null || ! $this->stillOpens($user->password, DemoAccounts::STAFF_PASSWORD)) {
                continue;
            }

            $accounts[] = [
                'key'         => $key,
                'name'        => $user->name,
                'email'       => $user->email,
                'active'      => $user->is_active,
                'role'        => $roles[$user->role]?->label ?? $user->role,
                'description' => $roles[$user->role]?->description,
            ];
        }

        return $accounts;
    }

    /** @return list<array<string, mixed>> */
    private function portalAccounts(): array
    {
        $clients = Client::whereIn('email', array_column(DemoAccounts::portal(), 'email'))
            ->where('portal_active', true)
            ->get()
            ->keyBy('email');

        $accounts = [];
        foreach (DemoAccounts::portal() as $key => $account) {
            $client = $clients[$account['email']] ?? null;

            if ($client === null || ! $this->stillOpens($client->password, DemoAccounts::CLIENT_PASSWORD)) {
                continue;
            }

            $accounts[] = [
                'key'       => $key,
                'name'      => $client->company_name ?: $client->name,
                'email'     => $client->email,
                'isCompany' => $client->type === 'company',
            ];
        }

        return $accounts;
    }

    /* ── Roles & access ────────────────────────────────────────────────── */

    /** @return array<string, string> module key => label, in matrix order */
    private function modules(bool $advisory): array
    {
        $modules = [];
        foreach (self::MODULES as $key => $module) {
            if ($key === 'advisory' && ! $advisory) {
                continue;
            }
            $modules[$key] = $module['label'];
        }

        return $modules;
    }

    /**
     * Every role with its access per module: full | partial | read | own | none.
     *
     * @return list<array<string, mixed>>
     */
    private function roles(bool $advisory): array
    {
        return Role::with('permissions:id,key')
            ->withCount('users')
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get()
            ->map(function (Role $role) use ($advisory) {
                // key => scope, minus what a switched-off module owns.
                $grants = [];
                foreach ($role->permissions as $permission) {
                    if (! Features::permissionDisabled($permission->key)) {
                        $grants[$permission->key] = $permission->pivot->scope;
                    }
                }

                $access = [];
                foreach (self::MODULES as $key => $module) {
                    if ($key === 'advisory' && ! $advisory) {
                        continue;
                    }
                    $access[$key] = $this->level($role->is_super, $grants, $module['view'], $module['manage']);
                }

                // A super role holds everything — but not a module that is off.
                $areas = [];
                foreach (self::AREAS as $key => $area) {
                    if (! $advisory && str_starts_with($key, 'advisory.')) {
                        continue;
                    }
                    $areas[$key] = $this->level($role->is_super, $grants, $area['view'], $area['manage']);
                }

                return [
                    'label'       => $role->label,
                    'description' => $role->description,
                    'isSuper'     => (bool) $role->is_super,
                    'isSystem'    => (bool) $role->is_system,
                    'users'       => $role->users_count,
                    'access'      => $access,
                    'areas'       => $areas,
                ];
            })
            ->all();
    }

    /**
     * @param  array<string, string>  $grants
     * @param  string|list<string>    $view    any one of these opens the area
     * @param  list<string>           $manage
     */
    private function level(bool $super, array $grants, string|array $view, array $manage): string
    {
        if ($super) {
            return 'full';
        }

        $view = collect((array) $view)->first(fn (string $key) => isset($grants[$key]));

        if ($view === null) {
            return 'none';
        }

        if ($grants[$view] === 'own') {
            return 'own';
        }

        $held = count(array_filter($manage, fn (string $key) => isset($grants[$key])));

        return match (true) {
            $held === count($manage) => 'full',
            $held > 0                => 'partial',
            default                  => 'read',
        };
    }

    /* ── Live figures (demo only) ──────────────────────────────────────── */

    /** @return array<string, int|float> */
    private function counts(bool $advisory): array
    {
        $counts = [
            'clients'         => Client::count(),
            'companies'       => Client::where('type', 'company')->count(),
            'portal'          => Client::where('portal_active', true)->count(),
            'cases'           => LegalCase::count(),
            'casesActive'     => LegalCase::where('status', CaseStatus::Active->value)->count(),
            'casesClosed'     => LegalCase::where('status', CaseStatus::Closed->value)->count(),
            'hearings'        => Hearing::count(),
            'hearingsAhead'   => Hearing::where('status', HearingStatus::Scheduled->value)->where('scheduled_at', '>=', today())->count(),
            'tasks'           => Task::count(),
            'tasksOpen'       => Task::whereIn('status', [TaskStatus::New->value, TaskStatus::InProgress->value, TaskStatus::Overdue->value])->count(),
            'documents'       => Document::count(),
            'contracts'       => FeeContract::count(),
            'invoices'        => Invoice::count(),
            'receipts'        => Receipt::count(),
            'collected'       => (float) Receipt::sum('amount_collected'),
            'staff'           => User::count(),
            'roles'           => Role::count(),
        ];

        if ($advisory) {
            $counts += [
                'requests'          => LegalRequest::count(),
                'companyContracts'  => AdvisoryContract::count(),
                'obligations'       => Obligation::count(),
            ];
        }

        return $counts;
    }

    /**
     * Ready-made examples for the tour — taken ONLY from the demo's own portal
     * clients, so a real database can never surface a real record here.
     *
     * @return array<string, array{title:string, url:string}|null>
     */
    private function examples(bool $advisory): array
    {
        $demoClients = Client::whereIn('email', array_column(DemoAccounts::portal(), 'email'))->pluck('id');

        $case = LegalCase::whereIn('client_id', $demoClients)
            ->where('status', CaseStatus::Active->value)
            ->withCount('hearings')
            ->orderByDesc('hearings_count')
            ->first();

        $invoice = Invoice::whereIn('client_id', $demoClients)
            ->where('status', InvoiceStatus::PartiallyPaid->value)
            ->has('paymentProofs')
            ->first();

        $contract = FeeContract::whereIn('client_id', $demoClients)
            ->where('status', ContractStatus::Active->value)
            ->whereNotNull('case_id')
            ->first();

        // Invoice and contract numbers are Latin-script codes, and this page is
        // Arabic-only outside the credential boxes — those two are described
        // in words by the page and linked, never quoted.
        $examples = [
            'case'     => $case ? ['title' => $case->subject, 'url' => route('cases.show', $case)] : null,
            'invoice'  => $invoice ? ['title' => null, 'url' => route('finance.invoices.show', $invoice)] : null,
            'contract' => $contract ? ['title' => null, 'url' => route('finance.contracts.show', $contract)] : null,
        ];

        if ($advisory) {
            $awaiting = LegalRequest::whereIn('client_id', $demoClients)->where('status', LegalRequestStatus::PendingClient->value)->first();
            $review   = LegalRequest::whereIn('client_id', $demoClients)->where('status', LegalRequestStatus::UnderReview->value)->first();
            $working  = LegalRequest::whereIn('client_id', $demoClients)->where('status', LegalRequestStatus::InProgress->value)
                ->whereNotNull('advisory_contract_id')->first();
            $company  = Client::whereIn('id', $demoClients)->where('type', 'company')->first();

            $examples += [
                'awaiting' => $awaiting ? ['title' => $awaiting->subject, 'url' => route('advisory.requests.show', $awaiting)] : null,
                'review'   => $review ? ['title' => $review->subject, 'url' => route('advisory.requests.show', $review)] : null,
                'working'  => $working ? ['title' => $working->subject, 'url' => route('advisory.requests.show', $working)] : null,
                'company'  => $company ? ['title' => $company->company_name ?: $company->name, 'url' => route('advisory.companies.show', $company)] : null,
            ];
        }

        return $examples;
    }

    /* ── Status vocabularies, straight from the enums ──────────────────── */

    /** @return array<string, array<string, string>> */
    private function labels(): array
    {
        $map = fn (array $cases): array => collect($cases)->mapWithKeys(fn ($case) => [$case->value => $case->label()])->all();

        return [
            'case'        => $map(CaseStatus::cases()),
            'outcome'     => $map(CaseOutcome::cases()),
            'hearing'     => $map(HearingStatus::cases()),
            'task'        => $map(TaskStatus::cases()),
            'contract'    => $map(ContractStatus::cases()),
            'installment' => $map(InstallmentStatus::cases()),
            'invoice'     => $map(InvoiceStatus::cases()),
            'request'     => $map(LegalRequestStatus::cases()),
            'stage'       => $map(AdvisoryContractStage::cases()),
            'obligation'  => $map(ObligationStatus::cases()),
        ];
    }
}
