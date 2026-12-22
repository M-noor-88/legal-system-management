<?php

namespace Database\Seeders;

use App\Domain\Advisory\Services\AdvisoryContractService;
use App\Domain\Cases\Services\NumberGenerator;
use App\Enums\AdvisoryContractStage;
use App\Enums\CaseOutcome;
use App\Enums\CaseStatus;
use App\Enums\CaseType;
use App\Enums\ClientAttendance;
use App\Enums\ClientRole;
use App\Enums\ClientStatus;
use App\Enums\ClientType;
use App\Enums\HearingResult;
use App\Enums\HearingStatus;
use App\Enums\HearingType;
use App\Enums\LegalRequestSource;
use App\Enums\LegalRequestStatus;
use App\Enums\ObligationRecurrence;
use App\Enums\ObligationStatus;
use App\Enums\TaskPriority;
use App\Enums\TaskStatus;
use App\Enums\UserRole;
use App\Models\AdvisoryContract;
use App\Models\Client;
use App\Models\ClientContact;
use App\Models\ClientLegalTeam;
use App\Models\Court;
use App\Models\Hearing;
use App\Models\HearingMinutes;
use App\Models\LegalCase;
use App\Models\LegalRequest;
use App\Models\Obligation;
use App\Models\OfficeSetting;
use App\Models\RequestAttachment;
use App\Models\RequestComment;
use App\Models\Task;
use App\Models\User;
use App\Support\Features;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * Realistic showcase dataset for a Saudi law office.
 *
 * Seeds a complete, believable demo:
 *   • 5 staff — one per role (admin, office manager, secretary, lawyer, accountant)
 *   • 4 clients — 2 Saudi companies + 2 individuals, with varied account statuses
 *   • 2 cases — an active commercial dispute and a won-and-closed labor case
 *   • 6 hearings (+ minutes) — covering every hearing status, result and attendance
 *   • 10 tasks — covering every task status and priority
 *
 * Chosen specifically to exercise the full range of statuses across the system.
 * Self-sufficient (seeds courts + office settings if missing) and safe to run
 * repeatedly (skips when the demo data is already present).
 *
 *   php artisan db:seed --class=DemoSeeder      # standalone
 *   php artisan migrate:fresh --seed            # via DatabaseSeeder
 *
 * Demo credentials (documented for the showcase):
 *   Staff   → password: Demo@123456     (e.g. faisal.lawyer@legaloffice.sa)
 *   Clients → password: Client@123456   (portal-enabled clients only)
 */
class DemoSeeder extends Seeder
{
    private const STAFF_PASSWORD  = 'Demo@123456';
    private const CLIENT_PASSWORD = 'Client@123456';

    public function run(): void
    {
        if (User::where('email', 'faisal.lawyer@legaloffice.sa')->exists()) {
            $this->command?->warn('DemoSeeder: demo data already present — skipping.');

            return;
        }

        // Prerequisites — make the seeder runnable on a freshly-migrated DB.
        if (Court::count() === 0) {
            $this->call(CourtsSeeder::class);
        }
        if (OfficeSetting::count() === 0) {
            $this->call(OfficeSettingsSeeder::class);
        }

        DB::transaction(function () {
            $users   = $this->seedUsers();
            $clients = $this->seedClients();
            $cases   = $this->seedCases($users, $clients);
            $this->seedHearings($cases, $users['lawyer']);
            $this->seedTasks($cases, $users);

            // Demo data for a module this deployment did not buy would be
            // unreachable rows only a support call could explain.
            if (Features::enabled('advisory')) {
                $this->seedAdvisory($users, $clients);
            }
        });

        $this->command?->info(
            'DemoSeeder: 5 users · 4 clients · 2 cases · 6 hearings · 10 tasks'
            .(Features::enabled('advisory')
                ? ' · 3 representatives · 2 legal-team members · 7 legal requests · '
                    .'4 comments · 2 attachments · 4 company contracts · 5 obligations'
                : ' (advisory module disabled — skipped)')
            .' seeded.'
        );
    }

    /** Five staff members — one per role. */
    private function seedUsers(): array
    {
        $make = fn (string $name, string $email, UserRole $role): User => User::create([
            'name'      => $name,
            'email'     => $email,
            'password'  => self::STAFF_PASSWORD,   // hashed by the model cast
            'role'      => $role->value,
            'is_active' => true,
        ]);

        return [
            'admin'      => $make('عبدالله بن محمد الراشد',     'abdullah.admin@legaloffice.sa',     UserRole::SystemAdmin),
            'manager'    => $make('خالد بن سعد القحطاني',       'khalid.manager@legaloffice.sa',     UserRole::OfficeManager),
            'secretary'  => $make('نورة بنت عبدالعزيز الحربي',  'noura.secretary@legaloffice.sa',    UserRole::Secretary),
            'lawyer'     => $make('فيصل بن إبراهيم العتيبي',    'faisal.lawyer@legaloffice.sa',      UserRole::Lawyer),
            'accountant' => $make('ريم بنت فهد الدوسري',        'reem.accountant@legaloffice.sa',    UserRole::Accountant),
        ];
    }

    /** Four clients: two companies + two individuals, with a spread of statuses. */
    private function seedClients(): array
    {
        $faisaliah = Client::create([
            'type'              => ClientType::Company->value,
            'name'              => 'عبدالرحمن بن خالد الفيصل',
            'company_name'      => 'شركة الفيصلية للتجارة والمقاولات',
            'commercial_reg'    => '1010234567',
            'tax_number'        => '300012345600003',
            'authorized_person' => 'عبدالرحمن بن خالد الفيصل',
            'phone'             => '0112345678',
            'email'             => 'info@alfaisaliah.com.sa',
            'city'              => 'riyadh',
            'status'            => ClientStatus::Active->value,
            'portal_active'     => true,
            'password'          => self::CLIENT_PASSWORD,
            'notes'             => 'عميل مؤسسي — عقود توريد متعددة مع المكتب.',
        ]);

        $najd = Client::create([
            'type'              => ClientType::Company->value,
            'name'              => 'سلمان بن ناصر العمري',
            'company_name'      => 'مؤسسة نجد الحديثة للاستثمار',
            'commercial_reg'    => '2050112233',
            'tax_number'        => '310045678900003',
            'authorized_person' => 'سلمان بن ناصر العمري',
            'phone'             => '0138765432',
            'email'             => 'contact@najd-investment.sa',
            'city'              => 'dammam',
            'status'            => ClientStatus::Inactive->value,
            'portal_active'     => false,
            'notes'             => 'حساب غير نشط حالياً — لا توجد قضايا جارية.',
        ]);

        $fahad = Client::create([
            'type'          => ClientType::Individual->value,
            'name'          => 'فهد بن عبدالله المطيري',
            'national_id'   => '1045678912',
            'phone'         => '0501234567',
            'email'         => 'fahad.almutairi@gmail.com',
            'city'          => 'jeddah',
            'status'        => ClientStatus::Active->value,
            'portal_active' => true,
            'password'      => self::CLIENT_PASSWORD,
            'notes'         => 'موكّل في دعوى عمالية ضد جهة عمله السابقة.',
        ]);

        $munira = Client::create([
            'type'          => ClientType::Individual->value,
            'name'          => 'منيرة بنت سعد الشهري',
            'national_id'   => '1098765432',
            'phone'         => '0559876543',
            'email'         => 'munira.alshehri@hotmail.com',
            'city'          => 'abha',
            'status'        => ClientStatus::Suspended->value,
            'portal_active' => false,
            'notes'         => 'حساب موقوف لحين استكمال الوكالة الشرعية.',
        ]);

        return compact('faisaliah', 'najd', 'fahad', 'munira');
    }

    /** Two cases: an active commercial dispute and a closed (won) labor case. */
    private function seedCases(array $users, array $clients): array
    {
        $commercialCourt = Court::where('name', 'المحكمة التجارية')->where('city', 'الرياض')->value('id');
        $laborCourt      = Court::where('name', 'المحكمة العمالية')->where('city', 'الرياض')->value('id');

        $commercial = LegalCase::create([
            'case_number'       => NumberGenerator::nextCase(),
            'client_id'         => $clients['faisaliah']->id,
            'lawyer_id'         => $users['lawyer']->id,
            'court_id'          => $commercialCourt,
            'court_division'    => 'الدائرة التجارية الثالثة',
            'subject'           => 'مطالبة مالية بقيمة عقد توريد مواد بناء لم يُنفَّذ',
            'type'              => CaseType::Commercial->value,
            'client_role'       => ClientRole::Plaintiff->value,
            'najiz_case_number' => '4510023456',
            'description'       => 'تطالب الشركة المدّعية بإلزام المدّعى عليه بسداد قيمة عقد توريد مواد بناء بمبلغ ٤٨٠٬٠٠٠ ريال مع التعويض عن أضرار التأخير، إثر إخلاله بتنفيذ العقد المبرم بينهما.',
            'status'            => CaseStatus::Active->value,
            'filed_at'          => now()->subMonths(4),
        ]);

        $labor = LegalCase::create([
            'case_number'       => NumberGenerator::nextCase(),
            'client_id'         => $clients['fahad']->id,
            'lawyer_id'         => $users['lawyer']->id,
            'court_id'          => $laborCourt,
            'court_division'    => 'الدائرة العمالية الأولى',
            'subject'           => 'دعوى عمالية للمطالبة بمستحقات نهاية الخدمة وأجور متأخرة',
            'type'              => CaseType::Labor->value,
            'client_role'       => ClientRole::Plaintiff->value,
            'najiz_case_number' => '4520034567',
            'description'       => 'دعوى مقامة من الموكّل ضد جهة عمله السابقة للمطالبة بمكافأة نهاية الخدمة وأجور ثلاثة أشهر متأخرة، وقد صدر الحكم لصالحه.',
            'status'            => CaseStatus::Closed->value,
            'outcome'           => CaseOutcome::Won->value,
            'filed_at'          => now()->subMonths(10),
            'closed_at'         => now()->subMonth(),
        ]);

        return compact('commercial', 'labor');
    }

    /**
     * Six hearings spanning every status (scheduled / completed / cancelled),
     * every result, and every attendance value. Completed hearings get minutes.
     */
    private function seedHearings(array $cases, User $lawyer): void
    {
        $commercial = $cases['commercial'];
        $labor      = $cases['labor'];

        // ── Case 1 (active commercial) — two past, two upcoming ──
        $h1 = $this->hearing($commercial, $lawyer, HearingType::Preliminary, now()->subDays(90)->setTime(10, 0), HearingStatus::Completed);
        $this->minutes(
            $h1, HearingResult::Heard, ClientAttendance::Present,
            'عُقدت الجلسة التمهيدية وتبادل الطرفان المذكرات، وحدّدت المحكمة موعد جلسة المرافعة.',
            nextAction: 'إعداد مذكرة الرد على دفوع المدّعى عليه.',
        );

        $h2 = $this->hearing($commercial, $lawyer, HearingType::Pleading, now()->subDays(45)->setTime(11, 30), HearingStatus::Completed);
        $this->minutes(
            $h2, HearingResult::Postponed, ClientAttendance::Represented,
            'طلب وكيل المدّعى عليه مهلة لتقديم مستندات إضافية، فقررت المحكمة التأجيل.',
            decision: 'التأجيل لجلسة لاحقة لاستكمال المستندات.',
            nextAction: 'متابعة تقديم حافظة المستندات قبل الجلسة القادمة.',
            nextAt: now()->addDays(14),
        );

        $this->hearing($commercial, $lawyer, HearingType::Pleading, now()->addDays(14)->setTime(9, 30), HearingStatus::Scheduled, reminderDays: 3);
        $this->hearing($commercial, $lawyer, HearingType::Pleading, now()->subDays(20)->setTime(10, 0), HearingStatus::Cancelled);

        // ── Case 2 (closed labor) — both completed ──
        $h5 = $this->hearing($labor, $lawyer, HearingType::Pleading, now()->subDays(120)->setTime(9, 0), HearingStatus::Completed);
        $this->minutes(
            $h5, HearingResult::Reserved, ClientAttendance::Absent,
            'استمعت المحكمة إلى المرافعة الختامية وحجزت القضية للحكم.',
            nextAction: 'انتظار موعد النطق بالحكم.',
        );

        $h6 = $this->hearing($labor, $lawyer, HearingType::Judgment, now()->subDays(35)->setTime(12, 0), HearingStatus::Completed);
        $this->minutes(
            $h6, HearingResult::JudgmentIssued, ClientAttendance::Present,
            'نطقت المحكمة بالحكم في القضية.',
            decision: 'الحكم بإلزام المدّعى عليه بدفع مستحقات نهاية الخدمة والأجور المتأخرة للمدّعي.',
            nextAction: 'استلام صورة الحكم وأرشفة ملف القضية.',
        );
    }

    private function hearing(LegalCase $case, User $lawyer, HearingType $type, Carbon $at, HearingStatus $status, int $reminderDays = 1): Hearing
    {
        return Hearing::create([
            'case_id'          => $case->id,
            'lawyer_id'        => $lawyer->id,
            'court_id'         => $case->court_id,
            'court_division'   => $case->court_division,
            'type'             => $type->value,
            'scheduled_at'     => $at,
            'status'           => $status->value,
            'reminder_days'    => $reminderDays,
            'reminder_sent_at' => $at->isPast() ? $at->copy()->subDays($reminderDays) : null,
        ]);
    }

    private function minutes(
        Hearing $hearing,
        HearingResult $result,
        ClientAttendance $attendance,
        string $proceedings,
        ?string $decision = null,
        ?string $nextAction = null,
        ?Carbon $nextAt = null,
    ): void {
        HearingMinutes::create([
            'hearing_id'        => $hearing->id,
            'result'            => $result->value,
            'client_attendance' => $attendance->value,
            'proceedings'       => $proceedings,
            'court_decision'    => $decision,
            'next_action'       => $nextAction,
            'next_hearing_at'   => $nextAt,
        ]);
    }

    /** Ten tasks covering every status and priority, case-linked and standalone. */
    private function seedTasks(array $cases, array $users): void
    {
        $c1 = $cases['commercial']->id;
        $c2 = $cases['labor']->id;

        [$admin, $manager, $secretary, $lawyer, $accountant] = [
            $users['admin']->id, $users['manager']->id, $users['secretary']->id,
            $users['lawyer']->id, $users['accountant']->id,
        ];

        // [title, case_id, priority, status, due_date, assigned_to, created_by]
        $rows = [
            ['إعداد مذكرة الدفاع الابتدائية',                 $c1,   TaskPriority::High,   TaskStatus::InProgress, now()->addDays(5),    $lawyer,     $manager],
            ['مراجعة عقد التوريد محل النزاع',                  $c1,   TaskPriority::Medium, TaskStatus::Completed,  now()->subDays(30),   $lawyer,     $lawyer],
            ['تجهيز حافظة المستندات للجلسة القادمة',           $c1,   TaskPriority::High,   TaskStatus::New,        now()->addDays(10),   $secretary,  $lawyer],
            ['تقديم لائحة المطالبة عبر بوابة ناجز',           $c1,   TaskPriority::High,   TaskStatus::Completed,  now()->subDays(100),  $lawyer,     $manager],
            ['متابعة سداد الرسوم القضائية',                   $c2,   TaskPriority::Low,    TaskStatus::Completed,  now()->subDays(150),  $accountant, $manager],
            ['إعداد مذكرة المطالبة بمستحقات نهاية الخدمة',     $c2,   TaskPriority::High,   TaskStatus::Completed,  now()->subDays(110),  $lawyer,     $lawyer],
            ['أرشفة ملف القضية بعد صدور الحكم',                $c2,   TaskPriority::Low,    TaskStatus::New,        now()->addDays(7),    $secretary,  $manager],
            ['تحديث بيانات العملاء في النظام',                null,  TaskPriority::Medium, TaskStatus::InProgress, now()->addDays(3),    $secretary,  $secretary],
            ['إعداد التقرير المالي الشهري للمكتب',             null,  TaskPriority::Medium, TaskStatus::Overdue,    now()->subDays(2),    $accountant, $manager],
            ['تجديد اشتراك المكتب في خدمة ناجز',              null,  TaskPriority::Low,    TaskStatus::Overdue,    now()->subDays(5),    $manager,    $admin],
        ];

        foreach ($rows as [$title, $caseId, $priority, $status, $due, $assignedTo, $createdBy]) {
            Task::create([
                'title'         => $title,
                'case_id'       => $caseId,
                'assigned_to'   => $assignedTo,
                'created_by'    => $createdBy,
                'priority'      => $priority->value,
                'status'        => $status->value,
                'due_date'      => $due->toDateString(),
                'reminder_days' => 1,
            ]);
        }
    }

    /**
     * The advisory unit: representatives, the standing legal team, and a spread
     * of legal requests.
     *
     * Deliberately uneven. الفيصلية is a healthy file — representatives, a legal
     * team, live requests. نجد has neither a team nor representatives, so the
     * company index actually shows its two risk indicators lit instead of an
     * all-green screen that proves nothing. And one request belongs to an
     * INDIVIDUAL, which is the case with no representative at all.
     *
     * Rows are created directly rather than through LegalRequestService: the
     * service fires assignment notifications, which a seeder has no business
     * queueing.
     */
    private function seedAdvisory(array $users, array $clients): void
    {
        $faisaliah = $clients['faisaliah'];
        $najd      = $clients['najd'];
        $fahad     = $clients['fahad'];

        // ── Representatives ────────────────────────────────────────────────
        // Only الفيصلية gets any: نجد stays empty on purpose so «بلا ممثلين»
        // has something to point at.
        $contacts = [];
        foreach ([
            ['أحمد بن سالم العتيبي', 'مدير الشؤون القانونية', '+966501112233', 'ahmed.legal@alfaisaliah.sa',  true],
            ['ريم بنت فهد الدوسري',  'مديرة المشتريات',       '+966502223344', 'reem.proc@alfaisaliah.sa',    false],
            ['ماجد بن علي الزهراني', 'المدير المالي',          '+966503334455', 'majed.fin@alfaisaliah.sa',    false],
        ] as [$name, $position, $phone, $email, $isPrimary]) {
            $contacts[] = ClientContact::create([
                'client_id'  => $faisaliah->id,
                'name'       => $name,
                'position'   => $position,
                'phone'      => $phone,
                'email'      => $email,
                'is_primary' => $isPrimary,
            ]);
        }

        // ── Legal team ─────────────────────────────────────────────────────
        foreach ([
            [$users['lawyer']->id,  'مستشار رئيسي'],
            [$users['manager']->id, 'مراجع ومعتمد'],
        ] as [$userId, $roleInTeam]) {
            ClientLegalTeam::create([
                'client_id'    => $faisaliah->id,
                'user_id'      => $userId,
                'role_in_team' => $roleInTeam,
            ]);
        }

        // ── Legal requests ─────────────────────────────────────────────────
        // A sequential counter, not NumberGenerator: the generator takes an
        // advisory lock per call, and these numbers are fixtures anyway.
        $number = 0;

        // [client, contact, type, priority, status, subject, assigned_to, due, department]
        $rows = [
            [$faisaliah, $contacts[1], 'contract_review', 'high',   LegalRequestStatus::InProgress,
                'مراجعة عقد توريد مواد بناء مع مؤسسة النخبة', $users['lawyer'], now()->addDays(4), 'إدارة المشتريات'],

            [$faisaliah, $contacts[0], 'legal_opinion', 'medium', LegalRequestStatus::UnderReview,
                'رأي قانوني في شرط التحكيم بعقود التوريد', $users['lawyer'], now()->addDays(2), 'الشؤون القانونية'],

            // Overdue and unassigned — the two risks the screens are built to surface.
            [$faisaliah, $contacts[0], 'letter_notice', 'high', LegalRequestStatus::New,
                'إعداد إنذار لمورّد متأخر عن التسليم', null, now()->subDays(3), 'إدارة المشتريات'],

            [$faisaliah, $contacts[2], 'consultation', 'low', LegalRequestStatus::Completed,
                'استشارة حول التزامات الزكاة على العقود طويلة الأجل', $users['lawyer'], now()->subDays(20), 'الإدارة المالية'],

            [$najd, null, 'admin_decision_review', 'medium', LegalRequestStatus::Cancelled,
                'مراجعة قرار إداري بإيقاف نشاط فرع الدمام', null, now()->subDays(40), null],

            // An individual client: no representative, no department — and that
            // is complete, not missing data.
            [$fahad, null, 'consultation', 'medium', LegalRequestStatus::InProgress,
                'استشارة بشأن حقوق نهاية الخدمة', $users['lawyer'], now()->addDays(9), null],
        ];

        $created = [];

        foreach ($rows as [$client, $contact, $type, $priority, $status, $subject, $assignee, $due, $department]) {
            $number++;

            $created[] = LegalRequest::create([
                'request_number'        => sprintf('LR-%04d', $number),
                'client_id'             => $client->id,
                'contact_id'            => $contact?->id,
                'type'                  => $type,
                'priority'              => $priority,
                'status'                => $status->value,
                'source'                => LegalRequestSource::Staff->value,
                'subject'               => $subject,
                'requesting_department' => $department,
                'assigned_to'           => $assignee?->id,
                'requested_by'          => $users['secretary']->id,
                'due_date'              => $due->toDateString(),
                'expected_days'         => 5,
                'requires_client_approval' => false,
                'approved_by'           => $status === LegalRequestStatus::Completed ? $users['manager']->id : null,
                'approved_at'           => $status === LegalRequestStatus::Completed ? now()->subDays(20) : null,
            ]);
        }

        // One request parked with the company, so `pending_client` and the whole
        // portal decision screen have something real behind them. It comes from
        // the portal too — otherwise `source = portal` never occurs in the demo
        // and the «وارد من بوابة الشركة» chip is never seen.
        $number++;
        $awaiting = LegalRequest::create([
            'request_number'           => sprintf('LR-%04d', $number),
            'client_id'                => $faisaliah->id,
            'contact_id'               => $contacts[0]->id,
            'type'                     => 'legal_opinion',
            'priority'                 => 'high',
            'status'                   => LegalRequestStatus::PendingClient->value,
            'source'                   => LegalRequestSource::Portal->value,
            'subject'                  => 'مذكرة رأي في تعديل لائحة الموارد البشرية',
            'requesting_department'    => 'الموارد البشرية',
            'assigned_to'              => $users['lawyer']->id,
            'requested_by'             => null,
            'due_date'                 => now()->addDays(3)->toDateString(),
            'expected_days'            => 7,
            'requires_client_approval' => true,
        ]);

        $this->seedTimeline($created, $awaiting, $users, $faisaliah, $contacts[0]);
        $this->seedContractsAndObligations($users, $faisaliah, $created[0]);
    }

    /**
     * The archive half of the unit (D-08, D-13).
     *
     * Uneven on purpose, exactly like the requests above. The four contracts
     * cover the four states an operator has to be able to tell apart at a
     * glance: one signed and running out inside its reminder window, one under
     * review because a live request points at it, one signed and quietly fine,
     * one archived. And the obligations include a late one, one due this week,
     * and an annual one that has already generated its next cycle — otherwise
     * the demo shows an all-green screen that proves nothing.
     *
     * @param  array<string, User>  $users
     */
    private function seedContractsAndObligations(array $users, Client $company, LegalRequest $liveReview): void
    {
        // Sequential numbers by hand: NumberGenerator needs a transaction and
        // these are fixtures, exactly as the request numbers above are.
        $expiring = AdvisoryContract::create([
            'contract_number' => 'AC-001',
            'client_id'       => $company->id,
            'title'           => 'عقد توريد أجهزة ومستلزمات مكتبية',
            'type'            => 'supply',
            'counterparty'    => 'مؤسسة الرياض للتجارة',
            'stage'           => AdvisoryContractStage::Signed->value,
            'start_date'      => now()->subYear()->toDateString(),
            // Inside its 30-day window, so «تنتهي قريباً» has something to show
            // and `reminders:contracts` has something to pick up.
            'end_date'        => now()->addDays(18)->toDateString(),
            'renewal_date'    => now()->addDays(4)->toDateString(),
            'reminder_days'   => 30,
        ]);

        // Stage NOT set to under_review by hand — it is derived from the request
        // linked below, which is the whole point of D-08.
        $underReview = AdvisoryContract::create([
            'contract_number' => 'AC-002',
            'client_id'       => $company->id,
            'title'           => 'عقد إيجار المقر الرئيسي',
            'type'            => 'lease',
            'counterparty'    => 'شركة الأفق العقارية',
            'stage'           => AdvisoryContractStage::Draft->value,
            'start_date'      => now()->subMonths(2)->toDateString(),
            'end_date'        => now()->addYears(2)->toDateString(),
            'reminder_days'   => 30,
        ]);

        AdvisoryContract::create([
            'contract_number' => 'AC-003',
            'client_id'       => $company->id,
            'title'           => 'اتفاقية عدم إفشاء مع شريك تقني',
            'type'            => 'non_disclosure',
            'counterparty'    => 'شركة بيانات الخليج',
            'stage'           => AdvisoryContractStage::Signed->value,
            'start_date'      => now()->subMonths(8)->toDateString(),
            'end_date'        => now()->addYears(3)->toDateString(),
            'reminder_days'   => 30,
        ]);

        AdvisoryContract::create([
            'contract_number' => 'AC-004',
            'client_id'       => $company->id,
            'title'           => 'عقد خدمات صيانة (منتهٍ)',
            'type'            => 'services',
            'counterparty'    => 'مؤسسة الصيانة المتكاملة',
            'stage'           => AdvisoryContractStage::Archived->value,
            'start_date'      => now()->subYears(3)->toDateString(),
            'end_date'        => now()->subYear()->toDateString(),
            'reminder_days'   => 30,
        ]);

        // Point the live review at AC-002 and let the derivation do its job, so
        // the demo shows a stage nobody typed.
        $liveReview->update(['advisory_contract_id' => $underReview->id]);
        app(AdvisoryContractService::class)->deriveStage($underReview->refresh());

        // ── Obligations ────────────────────────────────────────────────────
        Obligation::create([
            'client_id'           => $company->id,
            'responsible_user_id' => $users['lawyer']->id,
            'title'               => 'تجديد السجل التجاري',
            'type'                => 'license_renewal',
            'due_date'            => now()->subDays(6)->toDateString(),
            'status'              => ObligationStatus::Overdue->value,
            'reminder_days'       => 14,
            'recurrence'          => ObligationRecurrence::Annual->value,
        ]);

        Obligation::create([
            'client_id'           => $company->id,
            'responsible_user_id' => $users['manager']->id,
            'title'               => 'الرد على استفسار هيئة الزكاة والضريبة',
            'type'                => 'regulatory_reply',
            'due_date'            => now()->addDays(4)->toDateString(),
            'reminder_days'       => 7,
        ]);

        // Nobody responsible — «بلا مسؤول» needs something to point at, and it
        // is the figure that catches a deadline falling through the floor.
        Obligation::create([
            'client_id'     => $company->id,
            'title'         => 'اجتماع الجمعية العمومية السنوي',
            'type'          => 'periodic_meeting',
            'due_date'      => now()->addMonths(2)->toDateString(),
            'reminder_days' => 21,
            'recurrence'    => ObligationRecurrence::Annual->value,
        ]);

        // A closed cycle beside the one it generated — the clearest way to show
        // what closing a recurring obligation actually does.
        Obligation::create([
            'client_id'            => $company->id,
            'advisory_contract_id' => $expiring->id,
            'responsible_user_id'  => $users['lawyer']->id,
            'title'                => "تجديد العقد {$expiring->contract_number} — {$expiring->title}",
            'type'                 => 'contract_renewal',
            'due_date'             => now()->subYear()->toDateString(),
            'status'               => ObligationStatus::Done->value,
            'completed_at'         => now()->subYear()->addDays(2),
            'reminder_days'        => 30,
            'recurrence'           => ObligationRecurrence::Annual->value,
        ]);

        Obligation::create([
            'client_id'            => $company->id,
            'advisory_contract_id' => $expiring->id,
            'responsible_user_id'  => $users['lawyer']->id,
            'title'                => "تجديد العقد {$expiring->contract_number} — {$expiring->title}",
            'type'                 => 'contract_renewal',
            'due_date'             => $expiring->renewal_date->toDateString(),
            'reminder_days'        => 30,
            'recurrence'           => ObligationRecurrence::Annual->value,
        ]);
    }

    /**
     * Comments and attachments on the seeded requests.
     *
     * The point of the fixture is the CONTRAST: every screen that shows a
     * timeline or a file list must show an internal one next to an external one,
     * or nobody looking at the demo can tell whether the distinction is being
     * drawn at all.
     *
     * @param  array<int, LegalRequest>  $requests
     * @param  array<string, User>       $users
     */
    private function seedTimeline(array $requests, LegalRequest $awaiting, array $users, Client $company, ClientContact $contact): void
    {
        $inProgress = $requests[0];

        RequestComment::create([
            'legal_request_id' => $inProgress->id,
            'author_type'      => Client::class,
            'author_id'        => $company->id,
            'contact_id'       => $contact->id,
            'body'             => 'نرجو التركيز على البند الجزائي وشرط التسليم المتأخر.',
        ]);

        RequestComment::create([
            'legal_request_id' => $inProgress->id,
            'author_type'      => User::class,
            'author_id'        => $users['lawyer']->id,
            'body'             => 'وصلنا العقد، وسنوافيكم بالملاحظات خلال يومين.',
        ]);

        // The one that must never appear in the portal.
        RequestComment::create([
            'legal_request_id' => $inProgress->id,
            'author_type'      => User::class,
            'author_id'        => $users['manager']->id,
            'body'             => 'ملاحظة داخلية: راجع صياغة البند 7 قبل إرسالها للعميل.',
            'is_internal'      => true,
        ]);

        RequestComment::create([
            'legal_request_id' => $awaiting->id,
            'author_type'      => User::class,
            'author_id'        => $users['manager']->id,
            'body'             => 'أُرسل الطلب لاعتماد الشركة',
            'is_system'        => true,
        ]);

        // No file is written to disk — the rows exist so the lists render, and a
        // download would 404 by design (the controller checks Storage::exists).
        RequestAttachment::create([
            'legal_request_id'      => $inProgress->id,
            'uploaded_by_client_id' => $company->id,
            'name'                  => 'عقد التوريد الأصلي.pdf',
            'file_path'             => "advisory-requests/{$inProgress->id}/demo-original.pdf",
            'file_type'             => 'pdf',
            'file_size'             => 486_213,
            'is_internal'           => false,
        ]);

        RequestAttachment::create([
            'legal_request_id'    => $inProgress->id,
            'uploaded_by_user_id' => $users['lawyer']->id,
            'name'                => 'مسودة الملاحظات القانونية.docx',
            'file_path'           => "advisory-requests/{$inProgress->id}/demo-draft.docx",
            'file_type'           => 'docx',
            'file_size'           => 92_140,
            // Internal, like every staff upload starts.
            'is_internal'         => true,
        ]);
    }
}
