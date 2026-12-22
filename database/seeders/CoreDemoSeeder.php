<?php

namespace Database\Seeders;

use App\Domain\Cases\Services\NumberGenerator;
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
use App\Enums\TaskPriority;
use App\Enums\TaskStatus;
use App\Models\Client;
use App\Models\Court;
use App\Models\Hearing;
use App\Models\HearingMinutes;
use App\Models\LegalCase;
use App\Models\OfficeSetting;
use App\Models\Role;
use App\Models\Task;
use App\Models\User;
use App\Support\Demo\DemoAccounts;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use RuntimeException;

/**
 * Showcase dataset for a deployment WITHOUT the advisory module.
 *
 * Same shape and the same coverage intent as DemoSeeder — one staff member per
 * role, a spread of client statuses, an active case and a closed one, every
 * hearing and task status — but litigation-only:
 *
 *   • 5 staff — one per role (admin, office manager, secretary, lawyer, accountant)
 *   • 4 clients — 2 Saudi companies + 2 individuals, with varied account statuses
 *   • 2 cases — an active commercial dispute and a won-and-closed labor case
 *   • 6 hearings (+ minutes) — covering every hearing status, result and attendance
 *   • 10 tasks — covering every task status and priority
 *
 * 🔴 It touches NOTHING the `advisory` module owns: no representatives
 * (`client_contacts`), no legal team, no legal requests, comments or
 * attachments, no advisory contracts and no obligations — and no task carries a
 * `legal_request_id`. There is deliberately no `Features::enabled('advisory')`
 * branch here: this seeder IS the dataset for a firm that did not buy the
 * module, so the flag cannot change what it produces. A deployment that DID buy
 * it wants DemoSeeder, which seeds the advisory half behind that check.
 *
 * Its accounts are deliberately DISTINCT from DemoSeeder's — different people,
 * different mailbox domain — so both datasets can sit in one database (and in
 * one set of handover notes) without an ambiguous login. Case numbers come from
 * NumberGenerator, so running this after DemoSeeder continues the sequence
 * instead of colliding with it.
 *
 * The login accounts (staff + portal) are defined once in
 * App\Support\Demo\DemoAccounts: FullDemoSeeder builds on THIS seeder, and the
 * public guide page prints the same list, so all three read one definition.
 *
 * Self-sufficient (seeds courts, office settings and the RBAC baseline when
 * missing) and safe to run repeatedly (skips when its own data is present).
 *
 *   php artisan db:seed --class=CoreDemoSeeder      # standalone
 *
 * Demo credentials (documented for the showcase):
 *   Staff   → password: Demo@123456     (e.g. majed.lawyer@almizanlaw.sa)
 *   Clients → password: Client@123456   (portal-enabled clients only)
 */
class CoreDemoSeeder extends Seeder
{
    private const STAFF_PASSWORD  = DemoAccounts::STAFF_PASSWORD;
    private const CLIENT_PASSWORD = DemoAccounts::CLIENT_PASSWORD;

    /** The account whose presence means this seeder has already run. */
    public const MARKER_ACCOUNT = 'lawyer';

    public function run(): void
    {
        if (User::where('email', DemoAccounts::staffEmail(self::MARKER_ACCOUNT))->exists()) {
            $this->command?->warn('CoreDemoSeeder: demo data already present — skipping.');

            return;
        }

        // Prerequisites — make the seeder runnable on a freshly-migrated DB.
        // Roles come from the baseline migration on every deployment; the guard
        // covers a database whose RBAC rows were removed by hand, because
        // `users.role` is a foreign key onto `roles.key` and inserting a user
        // without them fails at the constraint rather than at a null check.
        if (Role::count() === 0) {
            $this->call(RolesPermissionsSeeder::class);
        }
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
        });

        $this->command?->info(
            'CoreDemoSeeder: 5 users · 4 clients · 2 cases · 6 hearings · 10 tasks seeded'
            .' (litigation only — no advisory data).'
        );
    }

    /** Five staff members — one per role, as defined in DemoAccounts. */
    private function seedUsers(): array
    {
        $users = [];

        foreach (DemoAccounts::staff() as $key => $account) {
            $users[$key] = User::create([
                'name'      => $account['name'],
                'email'     => $account['email'],
                'password'  => self::STAFF_PASSWORD,   // hashed by the model cast
                'role'      => $account['role'],
                'is_active' => true,
            ]);
        }

        return $users;
    }

    /** Four clients: two companies + two individuals, with a spread of statuses. */
    private function seedClients(): array
    {
        $bayan = Client::create([
            'type'              => ClientType::Company->value,
            'name'              => 'وليد بن عبدالله الزهراني',
            'company_name'      => 'مؤسسة البيان للمقاولات العامة',
            'commercial_reg'    => '1010556677',
            'tax_number'        => '300998877600003',
            'authorized_person' => 'وليد بن عبدالله الزهراني',
            'phone'             => '0114567890',
            'email'             => DemoAccounts::portalEmail('bayan'),
            'city'              => 'riyadh',
            'status'            => ClientStatus::Active->value,
            'portal_active'     => true,
            'password'          => self::CLIENT_PASSWORD,
            'notes'             => 'عميل مؤسسي — نزاع تجاري جارٍ ومطالبات مستخلصات متكررة.',
        ]);

        $waha = Client::create([
            'type'              => ClientType::Company->value,
            'name'              => 'طارق بن يوسف السبيعي',
            'company_name'      => 'شركة الواحة الخضراء للتجارة',
            'commercial_reg'    => '4030778899',
            'tax_number'        => '311223344500003',
            'authorized_person' => 'طارق بن يوسف السبيعي',
            'phone'             => '0126543210',
            'email'             => 'contact@alwaha-trading.sa',
            'city'              => 'jeddah',
            'status'            => ClientStatus::Inactive->value,
            'portal_active'     => false,
            'notes'             => 'حساب غير نشط حالياً — لا توجد قضايا جارية.',
        ]);

        $omar = Client::create([
            'type'          => ClientType::Individual->value,
            'name'          => 'عمر بن سعيد الشهراني',
            'national_id'   => '1032145698',
            'phone'         => '0553214569',
            'email'         => DemoAccounts::portalEmail('omar'),
            'city'          => 'khobar',
            'status'        => ClientStatus::Active->value,
            'portal_active' => true,
            'password'      => self::CLIENT_PASSWORD,
            'notes'         => 'موكّل في دعوى عمالية ضد جهة عمله السابقة.',
        ]);

        $amal = Client::create([
            'type'          => ClientType::Individual->value,
            'name'          => 'أمل بنت خالد العنزي',
            'national_id'   => '1087456321',
            'phone'         => '0567894123',
            'email'         => 'amal.alanazi@outlook.com',
            'city'          => 'buraidah',
            'status'        => ClientStatus::Suspended->value,
            'portal_active' => false,
            'notes'         => 'حساب موقوف لحين استكمال الوكالة الشرعية.',
        ]);

        return compact('bayan', 'waha', 'omar', 'amal');
    }

    /** Two cases: an active commercial dispute and a closed (won) labor case. */
    private function seedCases(array $users, array $clients): array
    {
        $commercial = LegalCase::create([
            'case_number'       => NumberGenerator::nextCase(),
            'client_id'         => $clients['bayan']->id,
            'lawyer_id'         => $users['lawyer']->id,
            'court_id'          => $this->courtId('المحكمة التجارية', 'الرياض'),
            'court_division'    => 'الدائرة التجارية الثانية',
            'subject'           => 'مطالبة مالية بمستخلصات مقاولة لم تُصرف',
            'type'              => CaseType::Commercial->value,
            'client_role'       => ClientRole::Plaintiff->value,
            'najiz_case_number' => '4530045678',
            'description'       => 'تطالب المؤسسة المدّعية بإلزام المدّعى عليه بصرف مستخلصات أعمال منفّذة بمبلغ ٦٢٠٬٠٠٠ ريال، مع التعويض عن تعطّل المعدات نتيجة تأخّر الصرف عن المواعيد المتفق عليها في العقد.',
            'status'            => CaseStatus::Active->value,
            'filed_at'          => now()->subMonths(5),
        ]);

        $labor = LegalCase::create([
            'case_number'       => NumberGenerator::nextCase(),
            'client_id'         => $clients['omar']->id,
            'lawyer_id'         => $users['lawyer']->id,
            'court_id'          => $this->courtId('المحكمة العمالية', 'الدمام'),
            'court_division'    => 'الدائرة العمالية الثالثة',
            'subject'           => 'دعوى عمالية للمطالبة بمكافأة نهاية الخدمة وبدل الإجازات',
            'type'              => CaseType::Labor->value,
            'client_role'       => ClientRole::Plaintiff->value,
            'najiz_case_number' => '4540056789',
            'description'       => 'دعوى مقامة من الموكّل ضد جهة عمله السابقة للمطالبة بمكافأة نهاية الخدمة وبدل الإجازات غير المستنفدة، وقد صدر الحكم لصالحه.',
            'status'            => CaseStatus::Closed->value,
            'outcome'           => CaseOutcome::Won->value,
            'filed_at'          => now()->subMonths(11),
            'closed_at'         => now()->subDays(25),
        ]);

        return compact('commercial', 'labor');
    }

    /**
     * The court a case is filed in.
     *
     * Falls back to the same court in another city, then to any court at all:
     * `legal_cases.court_id` is NOT NULL behind a foreign key, so a courts table
     * an office has renamed or pruned must not turn the demo into a constraint
     * violation halfway through the transaction.
     */
    private function courtId(string $name, string $city): int
    {
        $id = Court::where('name', $name)->where('city', $city)->value('id')
            ?? Court::where('name', $name)->value('id')
            ?? Court::orderBy('id')->value('id');

        if ($id === null) {
            throw new RuntimeException('CoreDemoSeeder: no courts found — run CourtsSeeder first.');
        }

        return (int) $id;
    }

    /**
     * Six hearings spanning every status (scheduled / completed / cancelled),
     * every result, and every attendance value. Completed hearings get minutes.
     */
    private function seedHearings(array $cases, User $lawyer): void
    {
        $commercial = $cases['commercial'];
        $labor      = $cases['labor'];

        // ── Case 1 (active commercial) — two past, one upcoming, one cancelled ──
        $h1 = $this->hearing($commercial, $lawyer, HearingType::Preliminary, now()->subDays(75)->setTime(10, 0), HearingStatus::Completed);
        $this->minutes(
            $h1, HearingResult::Heard, ClientAttendance::Present,
            'عُقدت الجلسة التمهيدية وقُيّدت الدعوى، وكلّفت المحكمة الطرفين بتبادل المذكرات خلال أسبوعين.',
            nextAction: 'إعداد مذكرة تفصيلية بقيمة المستخلصات المستحقة ومرفقاتها.',
        );

        $h2 = $this->hearing($commercial, $lawyer, HearingType::Pleading, now()->subDays(30)->setTime(11, 0), HearingStatus::Completed);
        $this->minutes(
            $h2, HearingResult::Postponed, ClientAttendance::Represented,
            'حضر وكيل المدّعى عليه وطلب مهلة لتعيين خبير حسابي لمراجعة المستخلصات.',
            decision: 'التأجيل لجلسة لاحقة مع إحالة المستخلصات إلى الخبرة الحسابية.',
            nextAction: 'متابعة تقرير الخبير الحسابي قبل موعد الجلسة القادمة.',
            nextAt: now()->addDays(21),
        );

        $this->hearing($commercial, $lawyer, HearingType::Pleading, now()->addDays(21)->setTime(9, 0), HearingStatus::Scheduled, reminderDays: 3);
        $this->hearing($commercial, $lawyer, HearingType::Pleading, now()->subDays(12)->setTime(10, 30), HearingStatus::Cancelled);

        // ── Case 2 (closed labor) — both completed ──
        $h5 = $this->hearing($labor, $lawyer, HearingType::Pleading, now()->subDays(100)->setTime(9, 30), HearingStatus::Completed);
        $this->minutes(
            $h5, HearingResult::Reserved, ClientAttendance::Absent,
            'استمعت المحكمة إلى المرافعة الختامية وحجزت القضية للحكم.',
            nextAction: 'انتظار موعد النطق بالحكم.',
        );

        $h6 = $this->hearing($labor, $lawyer, HearingType::Judgment, now()->subDays(28)->setTime(12, 0), HearingStatus::Completed);
        $this->minutes(
            $h6, HearingResult::JudgmentIssued, ClientAttendance::Present,
            'نطقت المحكمة بالحكم في القضية.',
            decision: 'الحكم بإلزام المدّعى عليه بدفع مكافأة نهاية الخدمة وبدل الإجازات للمدّعي.',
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
            ['إعداد مذكرة الرد على تقرير الخبير الحسابي',   $c1,   TaskPriority::High,   TaskStatus::InProgress, now()->addDays(6),   $lawyer,     $manager],
            ['حصر المستخلصات وربطها بمحاضر الاستلام',       $c1,   TaskPriority::Medium, TaskStatus::Completed,  now()->subDays(25),  $lawyer,     $lawyer],
            ['تجهيز حافظة المستندات لجلسة المرافعة',        $c1,   TaskPriority::High,   TaskStatus::New,        now()->addDays(14),  $secretary,  $lawyer],
            ['تقديم لائحة الدعوى عبر بوابة ناجز',           $c1,   TaskPriority::High,   TaskStatus::Completed,  now()->subDays(140), $lawyer,     $manager],
            ['سداد رسوم الخبرة الحسابية ومتابعة الإيصال',   $c1,   TaskPriority::Low,    TaskStatus::Completed,  now()->subDays(20),  $accountant, $manager],
            ['إعداد مذكرة احتساب مكافأة نهاية الخدمة',      $c2,   TaskPriority::High,   TaskStatus::Completed,  now()->subDays(105), $lawyer,     $lawyer],
            ['أرشفة ملف القضية بعد صدور الحكم',             $c2,   TaskPriority::Low,    TaskStatus::New,        now()->addDays(9),   $secretary,  $manager],
            ['تحديث بيانات التواصل للعملاء في النظام',      null,  TaskPriority::Medium, TaskStatus::InProgress, now()->addDays(4),   $secretary,  $secretary],
            ['إعداد التقرير المالي الشهري للمكتب',          null,  TaskPriority::Medium, TaskStatus::Overdue,    now()->subDays(3),   $accountant, $manager],
            ['تجديد رخصة مزاولة المهنة لمنسوبي المكتب',     null,  TaskPriority::Low,    TaskStatus::Overdue,    now()->subDays(8),   $manager,    $admin],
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
}
