<?php

namespace Database\Seeders\Demo;

use App\Domain\Advisory\Services\AdvisoryContractService;
use App\Domain\Cases\Services\NumberGenerator;
use App\Enums\AdvisoryContractStage;
use App\Enums\CaseStatus;
use App\Enums\ClientRole;
use App\Enums\HearingStatus;
use App\Enums\HearingType;
use App\Enums\LegalRequestSource;
use App\Enums\LegalRequestStatus;
use App\Enums\ObligationRecurrence;
use App\Enums\ObligationStatus;
use App\Enums\TaskPriority;
use App\Enums\TaskStatus;
use App\Models\AdvisoryContract;
use App\Models\CaseParty;
use App\Models\CaseTeam;
use App\Models\Client;
use App\Models\ClientContact;
use App\Models\ClientLegalTeam;
use App\Models\Court;
use App\Models\Document;
use App\Models\Hearing;
use App\Models\LegalCase;
use App\Models\LegalRequest;
use App\Models\Obligation;
use App\Models\RequestAttachment;
use App\Models\RequestComment;
use App\Models\Task;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use LogicException;

/**
 * Part 5 — the legal-administration unit (the `advisory` module): company
 * representatives, legal teams, legal requests with their timelines and files,
 * company contracts and recurring obligations.
 *
 * Uneven on purpose, because every screen of the unit is built to surface a
 * risk, and an all-green demo proves none of them:
 *
 *  - a company with no legal team and one with no representatives at all, so
 *    the company index lights both indicators;
 *  - an unassigned request that is past due AND already escalated, and a fresh
 *    unassigned one that is not yet;
 *  - a request returned from internal review with its reason, two awaiting
 *    internal approval, one awaiting the COMPANY (the portal account can
 *    approve it live), one approved by the company itself, one converted into
 *    a case, and one running inside an existing case;
 *  - contracts in all six stages — three of them DERIVED from their reviews by
 *    AdvisoryContractService::deriveStage(), never typed — and one inside both
 *    its renewal and its expiry window;
 *  - obligations open, overdue, closed and cancelled, in every recurrence, with
 *    closed cycles sitting beside the next cycle their closing generated.
 *
 * Timelines are the exact lines LegalRequestService writes, with the same
 * internal/external split, so the portal shows precisely what it would show.
 */
class AdvisoryDemoSeeder extends DemoSeederPart
{
    /** The row whose presence means this part already ran. */
    public const MARKER_SUBJECT = 'مراجعة عقد توريد حديد التسليح لمشروع برج الأعمال';

    private DemoFiles $files;

    /** @var array<string, ClientContact> */
    private array $contacts = [];

    /** @var array<string, AdvisoryContract> */
    private array $contracts = [];

    /** @var array<string, LegalRequest> */
    private array $requests = [];

    public function run(): void
    {
        if (LegalRequest::where('subject', self::MARKER_SUBJECT)->exists()) {
            $this->command?->warn('AdvisoryDemoSeeder: advisory demo data already present — skipping.');

            return;
        }

        $this->files = new DemoFiles;

        $this->representatives();
        $this->legalTeams();
        $this->companyContracts();
        $this->legalRequests();
        $this->deriveContractStages();
        $this->obligations();

        $this->say(sprintf(
            'Advisory: %d representatives · %d legal-team seats · %d legal requests · %d company contracts · %d obligations',
            count($this->contacts), ClientLegalTeam::count(), count($this->requests),
            count($this->contracts), Obligation::count(),
        ));
    }

    /* ── Representatives & legal teams ─────────────────────────────────── */

    /**
     * «الممثلون» — the people the office deals with day to day. Distinct from
     * `clients.authorized_person` (the signatory), on purpose: نجد-style
     * companies with neither are a real case, and the index must say so.
     */
    private function representatives(): void
    {
        // key => [company, name, position, phone, email, primary, since]
        $rows = [
            'bayan.legal'       => ['bayan', 'م. فهد بن سعود العنزي', 'مدير الشؤون القانونية', '+966501234411', 'fahad.legal@albayan-contracting.sa', true, -245],
            'bayan.procurement' => ['bayan', 'نوف بنت خالد السبيعي', 'مديرة المشتريات والعقود', '+966502345522', 'nouf.p@albayan-contracting.sa', false, -245],
            'bayan.finance'     => ['bayan', 'عبدالله بن ماجد الحربي', 'المدير المالي', '+966503456633', 'a.alharbi@albayan-contracting.sa', false, -200],
            'rawasi.ceo'        => ['rawasi', 'سلطان بن فهد الدوسري', 'الرئيس التنفيذي', '+966504567744', 'ceo@rawasi-gulf.sa', true, -158],
            'rawasi.compliance' => ['rawasi', 'ريما بنت عبدالعزيز الشهري', 'مديرة إدارة الالتزام', '+966505678855', 'compliance@rawasi-gulf.sa', false, -158],
            'sanabel.medical'   => ['sanabel', 'د. منصور بن علي الغامدي', 'المدير الطبي التنفيذي', '+966506789966', 'm.alghamdi@alsanabel-medical.sa', true, -170],
            'sanabel.hr'        => ['sanabel', 'غادة بنت سعيد الحارثي', 'مديرة الموارد البشرية', '+966507891177', 'hr@alsanabel-medical.sa', false, -170],
            'ufuq.plant'        => ['ufuq', 'يوسف بن إبراهيم الخالدي', 'مدير المصنع', '+966508912288', 'plant@alufuq-plastics.sa', true, -300],
        ];

        // Exactly one primary per company: the partial unique index
        // client_contacts_one_primary_idx would reject a second.
        foreach ($rows as $key => [$company, $name, $position, $phone, $email, $primary, $since]) {
            $at = $this->day($since, 10, 0);

            $this->contacts[$key] = ClientContact::create([
                'client_id'  => $this->client($company)->id,
                'name'       => $name,
                'position'   => $position,
                'phone'      => $phone,
                'email'      => $email,
                'is_primary' => $primary,
                'created_at' => $at,
                'updated_at' => $at,
            ]);
        }
    }

    /**
     * «الفريق القانوني» — and with it the meaning of scope «own» for a company
     * file: the adviser sees the companies whose team they sit on. الأفق and
     * الواحة get no team, so «بلا فريق قانوني» has something to point at.
     */
    private function legalTeams(): void
    {
        foreach ([
            ['bayan', 'lawyer', 'المستشار الرئيسي', -244],
            ['bayan', 'manager', 'المراجع والمعتمد', -244],
            ['rawasi', 'manager', 'المستشار الرئيسي', -157],
            ['rawasi', 'lawyer', 'مستشار مساند', -157],
            ['sanabel', 'lawyer', 'المستشار الرئيسي', -169],
        ] as [$company, $member, $roleInTeam, $since]) {
            $at = $this->day($since, 11, 0);

            ClientLegalTeam::create([
                'client_id'    => $this->client($company)->id,
                'user_id'      => $this->staff($member)->id,
                'role_in_team' => $roleInTeam,
                'created_at'   => $at,
                'updated_at'   => $at,
            ]);
        }
    }

    /* ── Company contracts ─────────────────────────────────────────────── */

    /**
     * Created in registration order (AC-NNN rises with it). Review-driven
     * stages start as `draft`; deriveContractStages() computes them from the
     * requests once those exist.
     */
    private function companyContracts(): void
    {
        $rows = [
            'maintenance' => [
                'client' => 'bayan', 'title' => 'عقد صيانة المعدات الثقيلة', 'type' => 'services',
                'counterparty' => 'مؤسسة الصيانة المتكاملة', 'stage' => AdvisoryContractStage::Signed,
                'start' => -347, 'end' => 18, 'renewal' => 4, 'reminder' => 30, 'created' => -350, 'file' => true,
                'notes' => 'يتجدد تلقائياً ما لم يُخطر أحد الطرفين الآخر قبل ثلاثين يوماً من نهايته.',
            ],
            'ops_archived' => [
                'client' => 'rawasi', 'title' => 'عقد خدمات تشغيل وصيانة المجمّع التجاري', 'type' => 'services',
                'counterparty' => 'شركة التشغيل الشامل', 'stage' => AdvisoryContractStage::Archived,
                'start' => -1095, 'end' => -365, 'renewal' => null, 'reminder' => 30, 'created' => -155, 'file' => true,
                'notes' => 'انتهى ولم يُجدَّد؛ حُفظ للرجوع إليه في نزاع سابق.',
            ],
            'warehouse' => [
                // Signed, then lapsed — moved to `expired` by contracts:mark-expired.
                'client' => 'ufuq', 'title' => 'عقد إيجار مستودع الدمام', 'type' => 'lease',
                'counterparty' => 'شركة المخازن الحديثة', 'stage' => AdvisoryContractStage::Expired,
                'start' => -374, 'end' => -9, 'renewal' => null, 'reminder' => 30, 'created' => -300, 'file' => true,
                'notes' => null,
            ],
            'nda' => [
                'client' => 'bayan', 'title' => 'اتفاقية عدم إفشاء مع مكتب استشارات هندسية', 'type' => 'non_disclosure',
                'counterparty' => 'دار الخبرة للاستشارات الهندسية', 'stage' => AdvisoryContractStage::Signed,
                'start' => -200, 'end' => 530, 'renewal' => null, 'reminder' => 30, 'created' => -205, 'file' => true,
                'notes' => null,
            ],
            'xray' => [
                'client' => 'sanabel', 'title' => 'عقد توريد أجهزة أشعة رقمية', 'type' => 'supply',
                'counterparty' => 'شركة التقنيات الطبية المتقدمة', 'stage' => AdvisoryContractStage::Signed,
                'start' => -148, 'end' => 217, 'renewal' => null, 'reminder' => 30, 'created' => -160, 'file' => true,
                'notes' => 'وُقّع بعد اعتماد ملاحظات المراجعة القانونية.',
            ],
            'agency' => [
                'client' => 'ufuq', 'title' => 'عقد وكالة توزيع حصرية في المنطقة الشرقية', 'type' => 'agency',
                'counterparty' => 'مؤسسة الشرق للتوزيع', 'stage' => AdvisoryContractStage::Signed,
                'start' => -116, 'end' => 614, 'renewal' => 249, 'reminder' => 30, 'created' => -130, 'file' => true,
                'notes' => null,
            ],
            'tower_lease' => [
                'client' => 'rawasi', 'title' => 'عقد إيجار برج المكاتب الإداري', 'type' => 'lease',
                'counterparty' => 'شركة الأبراج الذهبية للاستثمار', 'stage' => AdvisoryContractStage::Draft,
                'start' => 20, 'end' => 1115, 'renewal' => 750, 'reminder' => 60, 'created' => -48, 'file' => true,
                'notes' => null,
            ],
            'employment_template' => [
                'client' => 'sanabel', 'title' => 'نموذج عقد العمل الموحّد للكوادر الطبية', 'type' => 'employment',
                'counterparty' => null, 'stage' => AdvisoryContractStage::Draft,
                'start' => null, 'end' => null, 'renewal' => null, 'reminder' => 30, 'created' => -12, 'file' => false,
                'notes' => 'نموذج موحّد يُستخدم لجميع التعاقدات الطبية الجديدة.',
            ],
            'partnership' => [
                'client' => 'rawasi', 'title' => 'اتفاقية شراكة لتطوير مجمّع سكني', 'type' => 'partnership',
                'counterparty' => 'شركة أركان المستقبل العقارية', 'stage' => AdvisoryContractStage::Draft,
                'start' => null, 'end' => null, 'renewal' => null, 'reminder' => 30, 'created' => -9, 'file' => false,
                'notes' => null,
            ],
            'rebar' => [
                // Registered by the portal request itself (ensureForRequest); the
                // office has since classified it.
                'client' => 'bayan', 'title' => 'عقد توريد حديد التسليح لمشروع برج الأعمال', 'type' => 'supply',
                'counterparty' => 'شركة متانة لمواد البناء', 'stage' => AdvisoryContractStage::Draft,
                'start' => null, 'end' => null, 'renewal' => null, 'reminder' => 30, 'created' => -6, 'file' => false,
                'notes' => null,
            ],
            'pm_offer' => [
                'client' => 'bayan', 'title' => 'عقد توظيف مدير مشاريع', 'type' => 'employment',
                'counterparty' => 'م. خالد بن عمر الزهراني', 'stage' => AdvisoryContractStage::Draft,
                'start' => null, 'end' => null, 'renewal' => null, 'reminder' => 30, 'created' => -3, 'file' => false,
                'notes' => 'بانتظار استكمال المسوّدة من الموارد البشرية قبل طلب المراجعة.',
            ],
        ];

        foreach ($rows as $key => $row) {
            $created = $this->day($row['created'], 12, 0);
            $end     = $row['end'] !== null ? today()->addDays($row['end']) : null;
            $renewal = $row['renewal'] !== null ? today()->addDays($row['renewal']) : null;

            /** @var AdvisoryContract $contract */
            $contract = $this->asCauser($this->staff('manager'), fn () => DB::transaction(fn () => AdvisoryContract::create([
                'contract_number' => NumberGenerator::nextAdvisoryContract(),
                'client_id'       => $this->client($row['client'])->id,
                'title'           => $row['title'],
                'type'            => $row['type'],
                'counterparty'    => $row['counterparty'],
                'stage'           => $row['stage']->value,
                'start_date'      => $row['start'] !== null ? today()->addDays($row['start'])->toDateString() : null,
                'end_date'        => $end?->toDateString(),
                'renewal_date'    => $renewal?->toDateString(),
                'reminder_days'   => $row['reminder'],
                // reminders:contracts runs at 07:15 — each stamp on its own date.
                'renewal_reminder_sent_at' => $renewal ? $this->windowStamp($renewal, $row['reminder'], 7, 15, $row['stage']) : null,
                'expiry_reminder_sent_at'  => $end ? $this->windowStamp($end, $row['reminder'], 7, 15, $row['stage']) : null,
                'notes'           => $row['notes'],
                'created_at'      => $created,
                'updated_at'      => $created,
            ])), $created);

            if ($row['file']) {
                $file = $this->files->pdf("advisory-contracts/{$contract->id}", $row['title'], array_filter([
                    'رقم العقد'   => $contract->contract_number,
                    'الطرف الآخر' => (string) $row['counterparty'],
                    'تاريخ البدء' => $contract->start_date?->format('Y/m/d'),
                    'تاريخ الانتهاء' => $contract->end_date?->format('Y/m/d'),
                ]), ['النسخة الموقّعة من العقد كما أرشفها المكتب في الملف القانوني للشركة.']);

                // Query builder: attaching the copy is not a business event, and
                // the audit row would only repeat the creation.
                DB::table('advisory_contracts')->where('id', $contract->id)->update([
                    'file_path' => $file['path'],
                    'file_name' => $row['title'].'.pdf',
                    'file_size' => $file['size'],
                ]);
            }

            $this->contracts[$key] = $contract->refresh();
        }
    }

    /**
     * A reminder stamp for a contract date: set when the window has opened —
     * but only for a contract the sweep still looks at (not archived, and, for
     * an expired one, stamped back when it was still signed).
     */
    private function windowStamp(Carbon $date, int $days, int $hour, int $minute, AdvisoryContractStage $stage): ?Carbon
    {
        if ($stage === AdvisoryContractStage::Archived) {
            return null;
        }

        return $this->reminderStamp($date, $days, $hour, $minute);
    }

    /* ── Legal requests ────────────────────────────────────────────────── */

    private function legalRequests(): void
    {
        $specs = $this->requestSpecs();
        usort($specs, fn (array $a, array $b) => $a['created'] <=> $b['created']);

        foreach ($specs as $spec) {
            $this->request($spec);
        }
    }

    /**
     * Timeline entries:
     *   ['assign', at, staff]                      «أُسند الطلب إلى …» — internal
     *   ['review', at, staff]                      «أُرسل الطلب للمراجعة الداخلية» — internal
     *   ['return', at, staff, reason]              «أُعيد الطلب للتنفيذ — السبب: …» — internal
     *   ['to_client', at, staff]                   «أُرسل الطلب لاعتماد الشركة» — visible
     *   ['done', at, staff]                        «اعتُمد الطلب داخلياً — أصبح منجزاً» — visible
     *   ['client_done', at, contact|null]          «اعتمدت الشركة الطلب — أصبح منجزاً» — visible
     *   ['cancel', at, staff]                      «أُلغي الطلب» — visible
     *   ['staff', at, staff, body, internal]       a comment from the office
     *   ['client', at, contact|null, body]         a comment from the company's portal
     *
     * @return list<array<string, mixed>>
     */
    private function requestSpecs(): array
    {
        $d = fn (int $offset, int $h, int $m = 0): Carbon => $this->day($offset, $h, $m);

        return [
            [
                'key' => 'rebar', 'client' => 'bayan', 'contact' => 'bayan.procurement', 'source' => 'portal',
                'type' => 'contract_review', 'priority' => 'high', 'department' => 'إدارة المشتريات والعقود',
                'subject' => self::MARKER_SUBJECT,
                'description' => 'نرجو مراجعة مسودة عقد توريد حديد التسليح لمشروع برج الأعمال، مع التركيز على البنود الجزائية ومدد التسليم وآلية فحص المواد عند الاستلام.',
                'requested_by' => null, 'created' => $d(-6, 9, 40), 'due' => 3, 'expected' => 7, 'approval' => true,
                'contract' => 'rebar',
                'final' => ['status' => LegalRequestStatus::InProgress, 'assignee' => 'lawyer'],
                'timeline' => [
                    ['assign', $d(-6, 10, 15), 'lawyer'],
                    ['client', $d(-5, 11, 0), 'bayan.procurement', 'نرجو التركيز على البند الجزائي وشرط التسليم المتأخر، فقد واجهنا مشكلة مشابهة مع مورّد سابق.'],
                    ['staff', $d(-5, 13, 30), 'lawyer', 'وصلتنا المسودة، وسنوافيكم بالملاحظات خلال يومي عمل.', false],
                    ['staff', $d(-3, 9, 10), 'manager', 'ملاحظة داخلية: راجع صياغة بند الضمان قبل إرسال الملاحظات للعميل.', true],
                ],
                'attachments' => [
                    [$d(-6, 9, 41), 'client', 'مسودة عقد توريد حديد التسليح.pdf', 'pdf', false, ['مسودة العقد كما أرسلها المورّد للشركة قبل التوقيع.']],
                    [$d(-2, 15, 0), 'lawyer', 'جدول الملاحظات على العقد.docx', 'docx', true, ['البند الجزائي: الحد الأقصى للغرامة غير مناسب لقيمة العقد.', 'مدد التسليم: يلزم ربطها بجدول زمني ملحق بالعقد.']],
                ],
                'tasks' => [
                    ['مراجعة البنود الجزائية وشروط التسليم', 'lawyer', 'lawyer', TaskPriority::High, TaskStatus::InProgress, 2, -5],
                    ['إعداد جدول الملاحظات النهائي على العقد', 'lawyer', 'manager', TaskPriority::Medium, TaskStatus::New, 3, -4],
                ],
            ],
            [
                'key' => 'arbitration', 'client' => 'bayan', 'contact' => 'bayan.legal', 'source' => 'staff',
                'type' => 'legal_opinion', 'priority' => 'medium', 'department' => 'الشؤون القانونية',
                'subject' => 'رأي قانوني في صياغة شرط التحكيم بعقود المقاولات من الباطن',
                'description' => 'رأي قانوني في صياغة شرط التحكيم في عقود المقاولات من الباطن، ومدى قابلية تنفيذ أحكام التحكيم الصادرة خارج المملكة.',
                'requested_by' => 'secretary', 'created' => $d(-14, 10, 0), 'due' => 1, 'expected' => 10, 'approval' => false,
                'final' => ['status' => LegalRequestStatus::UnderReview, 'assignee' => 'lawyer'],
                'timeline' => [
                    ['assign', $d(-14, 10, 30), 'lawyer'],
                    ['review', $d(-2, 17, 0), 'lawyer'],
                ],
                'attachments' => [
                    [$d(-2, 16, 50), 'lawyer', 'مذكرة الرأي القانوني في شرط التحكيم.pdf', 'pdf', true, ['مسودة الرأي بانتظار الاعتماد الداخلي قبل إرسالها للشركة.']],
                ],
            ],
            [
                'key' => 'hr_policy', 'client' => 'bayan', 'contact' => 'bayan.legal', 'source' => 'portal',
                'type' => 'legal_opinion', 'priority' => 'high', 'department' => 'الموارد البشرية',
                'subject' => 'مذكرة رأي في تعديل لائحة تنظيم العمل',
                'description' => 'نرغب في رأيكم القانوني حول التعديلات المقترحة على لائحة تنظيم العمل، خاصةً ما يتعلق بالعمل المرن والجزاءات التأديبية.',
                'requested_by' => null, 'created' => $d(-20, 8, 50), 'due' => 2, 'expected' => 7, 'approval' => true,
                'final' => ['status' => LegalRequestStatus::PendingClient, 'assignee' => 'lawyer'],
                'timeline' => [
                    ['assign', $d(-20, 10, 0), 'lawyer'],
                    ['client', $d(-19, 9, 0), 'bayan.legal', 'أرفقنا المسودة الحالية للائحة مع التعديلات المقترحة.'],
                    ['review', $d(-6, 14, 0), 'lawyer'],
                    ['to_client', $d(-4, 11, 30), 'manager'],
                    ['staff', $d(-4, 11, 35), 'lawyer', 'أرفقنا المذكرة النهائية، نرجو الاطلاع عليها واعتمادها أو إعادتها بملاحظاتكم.', false],
                ],
                'attachments' => [
                    [$d(-19, 9, 1), 'client', 'لائحة تنظيم العمل - التعديلات المقترحة.pdf', 'pdf', false, ['المسودة الحالية للائحة مع التعديلات المقترحة من إدارة الموارد البشرية.']],
                    [$d(-4, 11, 20), 'lawyer', 'مذكرة الرأي القانوني في تعديل اللائحة.pdf', 'pdf', false, ['خلاصة الرأي: التعديلات متوافقة مع نظام العمل عدا بند الجزاءات التأديبية الذي يحتاج إلى اعتماد الجهة المختصة.']],
                ],
            ],
            [
                // Unassigned, past due, and already chased by advisory:flag-unassigned.
                'key' => 'late_supplier', 'client' => 'bayan', 'contact' => 'bayan.procurement', 'source' => 'portal',
                'type' => 'letter_notice', 'priority' => 'high', 'department' => 'إدارة المشتريات والعقود',
                'subject' => 'إعداد إنذار رسمي لمقاول باطن متأخر عن التسليم',
                'description' => 'تأخر مقاول الباطن في توريد وتركيب الواجهات الزجاجية عن الموعد المتفق عليه بأكثر من ثلاثين يوماً، ونرغب في توجيه إنذار رسمي له.',
                'requested_by' => null, 'created' => $d(-4, 8, 20), 'due' => -1, 'expected' => 3, 'approval' => false,
                'final' => ['status' => LegalRequestStatus::New],
                'escalated' => $d(-2, 8, 30),
                'attachments' => [
                    [$d(-4, 8, 21), 'client', 'محضر التأخير الموقّع من الاستشاري.pdf', 'pdf', false, ['محضر يثبت تأخر مقاول الباطن عن مواعيد التوريد والتركيب.']],
                ],
            ],
            [
                'key' => 'zakat', 'client' => 'bayan', 'contact' => 'bayan.finance', 'source' => 'staff',
                'type' => 'consultation', 'priority' => 'low', 'department' => 'الإدارة المالية',
                'subject' => 'استشارة حول المعاملة الزكوية للدفعات المقدّمة في عقود المقاولات',
                'description' => 'استيضاح المعاملة الزكوية والضريبية للدفعات المقدّمة التي تتسلمها المؤسسة قبل بدء التنفيذ.',
                'requested_by' => 'secretary', 'created' => $d(-75, 11, 0), 'due' => -60, 'expected' => 14, 'approval' => false,
                'final' => ['status' => LegalRequestStatus::Completed, 'assignee' => 'lawyer', 'approved_by' => 'manager', 'approved_at' => $d(-62, 13, 0)],
                'timeline' => [
                    ['assign', $d(-75, 12, 0), 'lawyer'],
                    ['review', $d(-63, 16, 0), 'lawyer'],
                    ['done', $d(-62, 13, 0), 'manager'],
                ],
                'attachments' => [
                    [$d(-62, 12, 45), 'lawyer', 'الرأي النهائي في المعاملة الزكوية.pdf', 'pdf', false, ['خلاصة الرأي في المعاملة الزكوية للدفعات المقدّمة.']],
                ],
            ],
            [
                'key' => 'concrete', 'client' => 'bayan', 'contact' => 'bayan.procurement', 'source' => 'staff',
                'type' => 'violation_study', 'priority' => 'high', 'department' => 'إدارة المشتريات والعقود',
                'subject' => 'دراسة إخلال المورّد بعقد توريد الخرسانة الجاهزة والمطالبة بالتعويض',
                'description' => 'تكررت مخالفة المورّد لمواصفات الخرسانة وتأخر التوريد، ما أدى إلى إيقاف صبّ الأسقف أسبوعين. نرغب في دراسة الموقف القانوني وإمكانية المطالبة بالتعويض.',
                'requested_by' => 'manager', 'created' => $d(-45, 10, 0), 'due' => -32, 'expected' => 14, 'approval' => false,
                'final' => ['status' => LegalRequestStatus::InProgress, 'assignee' => 'lawyer'],   // converted below
                // After the last case LitigationDemoSeeder opens, so case numbers
                // keep rising with the date each case was opened.
                'convert' => $d(-30, 10, 0),
                'timeline' => [
                    ['assign', $d(-45, 11, 0), 'lawyer'],
                    ['client', $d(-40, 10, 0), 'bayan.procurement', 'أرفقنا عقد التوريد، ومحاضر الاستلام في الطريق إليكم.'],
                    ['staff', $d(-33, 15, 0), 'lawyer', 'الإخلال ثابت بالمحاضر والتسوية الودية لم تنجح — أوصي بالتحويل إلى دعوى.', true],
                ],
                'attachments' => [
                    [$d(-40, 10, 1), 'client', 'عقد توريد الخرسانة الجاهزة.pdf', 'pdf', false, ['عقد توريد الخرسانة الجاهزة لمشروع برج الأعمال وملحق المواصفات الفنية.']],
                    [$d(-36, 12, 0), 'secretary', 'محاضر الاستلام ومخالفات المواصفات.pdf', 'pdf', true, ['محاضر استلام الشحنات المخالفة للمواصفات مع نتائج الفحص المخبري.']],
                ],
                'tasks' => [
                    ['حصر الشحنات المتأخرة والمخالفة للمواصفات', 'lawyer', 'lawyer', TaskPriority::High, TaskStatus::Completed, -34, -43],
                    ['إعداد لائحة الدعوى بالتعويض', 'lawyer', 'manager', TaskPriority::High, TaskStatus::Completed, -31, -33],
                ],
            ],
            [
                // Advisory work INSIDE an existing case — the other meaning of case_id.
                'key' => 'settlement', 'client' => 'bayan', 'contact' => 'bayan.legal', 'source' => 'staff',
                'type' => 'consultation', 'priority' => 'medium', 'department' => 'الشؤون القانونية',
                'subject' => 'رأي قانوني في جدوى الصلح مع المدّعى عليه في دعوى المستخلصات',
                'description' => 'عرض المالك تسوية ودية بنسبة من المستخلصات المطالب بها، والمطلوب تقدير جدوى الصلح مقارنةً بالاستمرار في الدعوى.',
                'requested_by' => 'manager', 'created' => $d(-10, 12, 0), 'due' => 5, 'expected' => 7, 'approval' => false,
                'case' => 'bayan_commercial',
                'final' => ['status' => LegalRequestStatus::InProgress, 'assignee' => 'lawyer'],
                'timeline' => [
                    ['assign', $d(-10, 12, 30), 'lawyer'],
                    ['client', $d(-7, 10, 0), 'bayan.legal', 'عرض علينا المالك تسوية بنسبة 70% من المستخلصات؛ نرغب في رأيكم قبل الجلسة القادمة.'],
                ],
            ],
            [
                'key' => 'tower_lease', 'client' => 'rawasi', 'contact' => 'rawasi.compliance', 'source' => 'staff',
                'type' => 'contract_review', 'priority' => 'medium', 'department' => 'إدارة الالتزام',
                'subject' => 'مراجعة عقد إيجار برج المكاتب الإداري',
                'description' => 'مراجعة عقد إيجار برج المكاتب قبل توقيعه، وبخاصة بنود الزيادة السنوية والصيانة والإخلاء.',
                'requested_by' => 'secretary', 'created' => $d(-48, 9, 30), 'due' => -35, 'expected' => 10, 'approval' => false,
                'contract' => 'tower_lease',
                'final' => ['status' => LegalRequestStatus::Completed, 'assignee' => 'lawyer', 'approved_by' => 'manager', 'approved_at' => $d(-36, 14, 0)],
                'timeline' => [
                    ['assign', $d(-48, 10, 0), 'lawyer'],
                    ['review', $d(-38, 16, 0), 'lawyer'],
                    ['return', $d(-37, 11, 0), 'manager', 'يلزم إضافة ملاحظة على بند الزيادة السنوية في الأجرة.'],
                    ['review', $d(-36, 10, 0), 'lawyer'],
                    ['done', $d(-36, 14, 0), 'manager'],
                ],
                'attachments' => [
                    [$d(-48, 9, 31), 'secretary', 'عقد إيجار برج المكاتب.pdf', 'pdf', true, ['نسخة العقد كما وردت من المؤجر.']],
                    [$d(-36, 13, 50), 'lawyer', 'الملاحظات النهائية على عقد الإيجار.pdf', 'pdf', false, ['ملاحظات المكتب على بنود الزيادة السنوية والصيانة والإخلاء.']],
                ],
            ],
            [
                'key' => 'permit', 'client' => 'rawasi', 'contact' => 'rawasi.ceo', 'source' => 'staff',
                'type' => 'admin_decision_review', 'priority' => 'medium', 'department' => 'الإدارة التنفيذية',
                'subject' => 'مراجعة قرار الأمانة بإيقاف رخصة البناء',
                'description' => 'مراجعة قرار إيقاف رخصة البناء وتقدير مدى سلامته وإمكانية التظلم منه.',
                'requested_by' => 'secretary', 'created' => $d(-100, 10, 0), 'due' => -90, 'expected' => 5, 'approval' => false,
                'final' => ['status' => LegalRequestStatus::Cancelled, 'assignee' => 'manager'],
                'timeline' => [
                    ['assign', $d(-100, 10, 30), 'manager'],
                    ['staff', $d(-97, 9, 0), 'manager', 'تقرر رفع دعوى إدارية للطعن في القرار، وسيُتابَع الموضوع ضمن القضية.', false],
                    ['cancel', $d(-97, 9, 5), 'manager'],
                ],
            ],
            [
                'key' => 'partnership', 'client' => 'rawasi', 'contact' => 'rawasi.ceo', 'source' => 'staff',
                'type' => 'contract_review', 'priority' => 'high', 'department' => 'الإدارة التنفيذية',
                'subject' => 'مراجعة اتفاقية شراكة لتطوير مجمّع سكني شمال الرياض',
                'description' => 'مراجعة اتفاقية الشراكة مع المطوّر الشريك، وبخاصة توزيع الحصص وآلية التخارج وحل النزاعات.',
                'requested_by' => 'secretary', 'created' => $d(-9, 11, 0), 'due' => 6, 'expected' => 10, 'approval' => false,
                'contract' => 'partnership',
                'final' => ['status' => LegalRequestStatus::InProgress, 'assignee' => 'manager'],
                'timeline' => [
                    ['assign', $d(-9, 11, 30), 'manager'],
                    ['staff', $d(-8, 10, 0), 'manager', 'نرجو تزويدنا بدراسة الجدوى المعتمدة للمشروع لاستكمال المراجعة.', false],
                ],
                'attachments' => [
                    [$d(-9, 11, 1), 'secretary', 'مسودة اتفاقية الشراكة.pdf', 'pdf', true, ['مسودة الاتفاقية كما أعدّها الشريك.']],
                ],
                'tasks' => [
                    ['تحليل توزيع الحصص وآلية التخارج', 'manager', 'manager', TaskPriority::High, TaskStatus::InProgress, 3, -8],
                ],
            ],
            [
                'key' => 'employment_template', 'client' => 'sanabel', 'contact' => 'sanabel.hr', 'source' => 'staff',
                'type' => 'contract_review', 'priority' => 'medium', 'department' => 'الموارد البشرية',
                'subject' => 'مراجعة نموذج عقد العمل الموحّد للكوادر الطبية',
                'description' => 'مراجعة النموذج الموحّد لعقود الكوادر الطبية وتحديثه وفق آخر تعديلات نظام العمل.',
                'requested_by' => 'secretary', 'created' => $d(-12, 10, 0), 'due' => 4, 'expected' => 10, 'approval' => false,
                'contract' => 'employment_template',
                'final' => ['status' => LegalRequestStatus::UnderReview, 'assignee' => 'lawyer'],
                'timeline' => [
                    ['assign', $d(-12, 10, 30), 'lawyer'],
                    ['review', $d(-3, 15, 0), 'lawyer'],
                ],
                'attachments' => [
                    [$d(-12, 10, 1), 'secretary', 'نموذج عقد العمل الحالي.docx', 'docx', true, ['النموذج المعمول به حالياً في المجموعة.']],
                    [$d(-3, 14, 50), 'lawyer', 'النموذج المعدّل مع الملاحظات.docx', 'docx', true, ['تعديل بند فترة التجربة.', 'إضافة بند الالتزام بسرية معلومات المرضى.']],
                ],
            ],
            [
                // Back from internal review: the reason survives on the request.
                'key' => 'radiology', 'client' => 'sanabel', 'contact' => 'sanabel.medical', 'source' => 'staff',
                'type' => 'violation_study', 'priority' => 'high', 'department' => 'الإدارة الطبية',
                'subject' => 'دراسة مخالفة الجهة الصحية بشأن ترخيص قسم الأشعة',
                'description' => 'تلقّت المجموعة إشعار مخالفة بشأن ترخيص قسم الأشعة، والمطلوب دراسة المخالفة وإعداد الرد النظامي عليها.',
                'requested_by' => 'secretary', 'created' => $d(-18, 9, 0), 'due' => 2, 'expected' => 14, 'approval' => false,
                'final' => ['status' => LegalRequestStatus::InProgress, 'assignee' => 'lawyer',
                    'rejection_reason' => 'يلزم إضافة السوابق النظامية المشابهة وتحديث الإحالات إلى اللائحة المعدّلة.'],
                'timeline' => [
                    ['assign', $d(-18, 9, 30), 'lawyer'],
                    ['review', $d(-8, 16, 0), 'lawyer'],
                    ['return', $d(-7, 10, 0), 'manager', 'يلزم إضافة السوابق النظامية المشابهة وتحديث الإحالات إلى اللائحة المعدّلة.'],
                ],
                'tasks' => [
                    ['جمع السوابق النظامية المشابهة', 'lawyer', 'manager', TaskPriority::High, TaskStatus::InProgress, 1, -7],
                ],
            ],
            [
                // Fresh and unassigned — in the inbox, not yet old enough to escalate.
                'key' => 'remote_work', 'client' => 'sanabel', 'contact' => 'sanabel.hr', 'source' => 'staff',
                'type' => 'consultation', 'priority' => 'low', 'department' => 'الموارد البشرية',
                'subject' => 'استشارة بشأن سياسة العمل عن بُعد للموظفين الإداريين',
                'description' => 'تدرس المجموعة اعتماد سياسة للعمل عن بُعد لبعض الوظائف الإدارية، وتطلب الإطار النظامي لذلك.',
                'requested_by' => 'secretary', 'created' => $d(-1, 13, 0), 'due' => 10, 'expected' => 5, 'approval' => false,
                'final' => ['status' => LegalRequestStatus::New],
            ],
            [
                'key' => 'execution_consult', 'client' => 'ufuq', 'contact' => 'ufuq.plant', 'source' => 'staff',
                'type' => 'consultation', 'priority' => 'medium', 'department' => 'الإدارة العامة',
                'subject' => 'استشارة في إجراءات التنفيذ على أموال المدين',
                'description' => 'صدر حكم نهائي لصالح المصنع، والمطلوب بيان إجراءات التنفيذ ومدتها التقديرية.',
                'requested_by' => 'secretary', 'created' => $d(-60, 10, 0), 'due' => -50, 'expected' => 7, 'approval' => false,
                'final' => ['status' => LegalRequestStatus::Completed, 'assignee' => 'lawyer', 'approved_by' => 'manager', 'approved_at' => $d(-52, 12, 0)],
                'timeline' => [
                    ['assign', $d(-60, 10, 30), 'lawyer'],
                    ['review', $d(-53, 15, 0), 'lawyer'],
                    ['done', $d(-52, 12, 0), 'manager'],
                ],
            ],
            [
                // An individual: no representative and no department — complete, not missing.
                'key' => 'omar_execution', 'client' => 'omar', 'contact' => null, 'source' => 'staff',
                'type' => 'consultation', 'priority' => 'medium', 'department' => null,
                'subject' => 'استشارة بشأن إجراءات تنفيذ حكم مستحقات نهاية الخدمة',
                'description' => 'يرغب الموكّل في معرفة إجراءات تنفيذ الحكم الصادر لصالحه ومدتها المتوقعة.',
                'requested_by' => 'secretary', 'created' => $d(-8, 10, 0), 'due' => 7, 'expected' => 7, 'approval' => false,
                'final' => ['status' => LegalRequestStatus::InProgress, 'assignee' => 'lawyer'],
                'timeline' => [
                    ['assign', $d(-8, 10, 30), 'lawyer'],
                    ['client', $d(-6, 19, 0), null, 'هل يمكن البدء بإجراءات التنفيذ قبل اعتماد عقد أتعاب المرحلة الجديدة؟'],
                    ['staff', $d(-5, 10, 0), 'lawyer', 'نعم، يمكن تقديم طلب التنفيذ، وقد أرسلنا لكم عقد الأتعاب المعدّل للاعتماد من البوابة.', false],
                ],
            ],
            [
                // Approved by the company itself, from the portal.
                'key' => 'termination_letter', 'client' => 'bayan', 'contact' => 'bayan.procurement', 'source' => 'portal',
                'type' => 'letter_notice', 'priority' => 'high', 'department' => 'إدارة المشتريات والعقود',
                'subject' => 'صياغة خطاب فسخ عقد مقاول باطن',
                'description' => 'نرغب في صياغة خطاب فسخ عقد مقاول باطن لتكرار إخلاله بالمواصفات رغم الإنذارات السابقة.',
                'requested_by' => null, 'created' => $d(-30, 9, 0), 'due' => -20, 'expected' => 5, 'approval' => true,
                'final' => ['status' => LegalRequestStatus::Completed, 'assignee' => 'lawyer', 'approved_by' => null, 'approved_at' => $d(-22, 18, 30)],
                'timeline' => [
                    ['assign', $d(-30, 10, 0), 'lawyer'],
                    ['review', $d(-26, 15, 0), 'lawyer'],
                    ['to_client', $d(-25, 10, 0), 'manager'],
                    ['client_done', $d(-22, 18, 30), 'bayan.procurement'],
                ],
                'attachments' => [
                    [$d(-25, 9, 50), 'lawyer', 'خطاب فسخ العقد - الصيغة النهائية.pdf', 'pdf', false, ['الصيغة النهائية لخطاب الفسخ المعتمدة للإرسال.']],
                ],
            ],
            // ── Earlier, closed work — the monthly chart needs a year behind it.
            $this->closedRequest('guarantees', 'bayan', 'bayan.legal', 'legal_opinion', 'low', 'رأي قانوني في الضمانات البنكية لعقود المقاولات', 'lawyer', -280, -270),
            $this->closedRequest('claim_letter', 'bayan', 'bayan.finance', 'letter_notice', 'high', 'إعداد خطاب مطالبة لمالك مشروع متأخر في صرف المستخلصات', 'lawyer', -240, -232),
            $this->closedRequest('offplan', 'rawasi', 'rawasi.ceo', 'consultation', 'medium', 'استشارة في متطلبات البيع على الخارطة', 'manager', -210, -195),
            $this->closedRequest('xray', 'sanabel', 'sanabel.medical', 'contract_review', 'medium', 'مراجعة عقد توريد أجهزة أشعة رقمية', 'lawyer', -160, -150, 'xray'),
            $this->closedRequest('agency', 'ufuq', 'ufuq.plant', 'contract_review', 'medium', 'مراجعة عقد وكالة توزيع حصرية في المنطقة الشرقية', 'lawyer', -130, -118, 'agency'),
        ];
    }

    /** @return array<string, mixed> */
    private function closedRequest(string $key, string $client, string $contact, string $type, string $priority, string $subject, string $assignee, int $created, int $done, ?string $contract = null): array
    {
        return [
            'key' => $key, 'client' => $client, 'contact' => $contact, 'source' => 'staff',
            'type' => $type, 'priority' => $priority, 'department' => null,
            'subject' => $subject, 'description' => null,
            'requested_by' => 'secretary', 'created' => $this->day($created, 10, 0),
            'due' => $done + 2, 'expected' => max(5, $done - $created), 'approval' => false,
            'contract' => $contract,
            'final' => ['status' => LegalRequestStatus::Completed, 'assignee' => $assignee,
                'approved_by' => 'manager', 'approved_at' => $this->day($done, 13, 0)],
            'timeline' => [
                ['assign', $this->day($created, 11, 0), $assignee],
                ['review', $this->day($done - 1, 15, 0), $assignee],
                ['done', $this->day($done, 13, 0), 'manager'],
            ],
        ];
    }

    /** @param  array<string, mixed>  $spec */
    private function request(array $spec): void
    {
        /** @var Carbon $created */
        $created  = $spec['created'];
        $client   = $this->client($spec['client']);
        $contact  = $spec['contact'] ? $this->contacts[$spec['contact']] : null;
        $final    = $spec['final'];
        $timeline = $spec['timeline'] ?? [];
        $lastAt   = $timeline === [] ? $created : end($timeline)[1];
        $requester = $spec['requested_by'] ? $this->staff($spec['requested_by']) : null;

        // Born `new` and unassigned, exactly as LegalRequestService::create
        // leaves it; the audit trail then records the move to its current state.
        /** @var LegalRequest $request */
        $request = $this->asCauser($requester, fn () => DB::transaction(fn () => LegalRequest::create([
            'request_number'           => NumberGenerator::nextLegalRequest(),
            'client_id'                => $client->id,
            'contact_id'               => $contact?->id,
            'type'                     => $spec['type'],
            'priority'                 => $spec['priority'],
            'status'                   => LegalRequestStatus::New->value,
            'source'                   => LegalRequestSource::from($spec['source'])->value,
            'subject'                  => $spec['subject'],
            'description'              => $spec['description'],
            'requesting_department'    => $spec['department'],
            'requested_by'             => $requester?->id,
            'due_date'                 => today()->addDays($spec['due'])->toDateString(),
            'expected_days'            => $spec['expected'],
            'requires_client_approval' => $spec['approval'],
            'case_id'                  => isset($spec['case']) ? $this->legalCase($spec['case'])->id : null,
            'advisory_contract_id'     => isset($spec['contract']) ? $this->contracts[$spec['contract']]->id : null,
            'created_at'               => $created,
            'updated_at'               => $created,
        ])), $created);

        if ($final['status'] !== LegalRequestStatus::New) {
            $actor = $this->lastActor($timeline);

            $this->asCauser($actor, fn () => $request->update([
                'status'           => $final['status']->value,
                'assigned_to'      => isset($final['assignee']) ? $this->staff($final['assignee'])->id : null,
                'approved_by'      => isset($final['approved_by']) && $final['approved_by'] ? $this->staff($final['approved_by'])->id : null,
                'approved_at'      => $final['approved_at'] ?? null,
                'rejection_reason' => $final['rejection_reason'] ?? null,
                'updated_at'       => $this->notAfterNow($lastAt),
            ]), $lastAt);
        }

        if (isset($spec['escalated'])) {
            // Not fillable on the model; written by EscalateUnassignedRequestJob.
            DB::table('legal_requests')->where('id', $request->id)->update(['escalated_at' => $spec['escalated']]);
        }

        $this->timeline($request, $client, $timeline);
        $attachments = $this->attachments($request, $client, $spec['attachments'] ?? []);
        $this->requestTasks($request, $spec['tasks'] ?? []);

        if (isset($spec['convert'])) {
            $this->convert($request->refresh(), $spec['convert'], $attachments);
        }

        $this->requests[$spec['key']] = $request->refresh();
    }

    /** @param  list<array<int, mixed>>  $timeline */
    private function lastActor(array $timeline): ?User
    {
        for ($i = count($timeline) - 1; $i >= 0; $i--) {
            [$kind, , $who] = $timeline[$i];

            if (in_array($kind, ['assign', 'review', 'return', 'to_client', 'done', 'cancel'], true)) {
                return $this->staff($who);
            }

            if ($kind === 'client_done') {
                return null;   // the company, from the portal — «النظام» in the audit trail
            }
        }

        return null;
    }

    /** @param  list<array<int, mixed>>  $timeline */
    private function timeline(LegalRequest $request, Client $client, array $timeline): void
    {
        foreach ($timeline as $entry) {
            [$kind, $at] = $entry;

            [$author, $body, $internal, $system, $contactKey] = match ($kind) {
                'assign'      => [$this->staff($entry[2]), 'أُسند الطلب إلى '.$this->staff($entry[2])->name, true, true, null],
                'review'      => [$this->staff($entry[2]), 'أُرسل الطلب للمراجعة الداخلية', true, true, null],
                'return'      => [$this->staff($entry[2]), 'أُعيد الطلب للتنفيذ — السبب: '.$entry[3], true, true, null],
                'to_client'   => [$this->staff($entry[2]), 'أُرسل الطلب لاعتماد الشركة', false, true, null],
                'done'        => [$this->staff($entry[2]), 'اعتُمد الطلب داخلياً — أصبح منجزاً', false, true, null],
                'client_done' => [$client, 'اعتمدت الشركة الطلب — أصبح منجزاً', false, true, $entry[2]],
                'cancel'      => [$this->staff($entry[2]), 'أُلغي الطلب', false, true, null],
                'staff'       => [$this->staff($entry[2]), $entry[3], $entry[4], false, null],
                'client'      => [$client, $entry[3], false, false, $entry[2]],
                default       => throw new LogicException("Unknown timeline entry «{$kind}»."),
            };

            RequestComment::create([
                'legal_request_id' => $request->id,
                'author_type'      => $author->getMorphClass(),
                'author_id'        => $author->getKey(),
                // Only a company author names a representative (RequestCommentService).
                'contact_id'       => $author instanceof Client && $contactKey ? $this->contacts[$contactKey]->id : null,
                'body'             => $body,
                'is_internal'      => $internal,
                'is_system'        => $system,
                'created_at'       => $at,
                'updated_at'       => $at,
            ]);
        }
    }

    /**
     * @param  list<array<int, mixed>>  $rows  [at, uploader key|'client', name, pdf|docx, internal, body]
     * @return list<RequestAttachment>
     */
    private function attachments(LegalRequest $request, Client $client, array $rows): array
    {
        $created = [];

        foreach ($rows as [$at, $uploader, $name, $format, $internal, $body]) {
            $title = pathinfo($name, PATHINFO_FILENAME);
            $file = $format === 'docx'
                ? $this->files->docx("advisory-requests/{$request->id}", $title, $body)
                : $this->files->pdf("advisory-requests/{$request->id}", $title, [
                    'رقم الطلب' => $request->request_number,
                    'الشركة'    => $client->company_name ?: $client->name,
                ], $body);

            $byClient = $uploader === 'client';

            $created[] = RequestAttachment::create([
                'legal_request_id'      => $request->id,
                'uploaded_by_user_id'   => $byClient ? null : $this->staff($uploader)->id,
                'uploaded_by_client_id' => $byClient ? $client->id : null,
                'name'                  => $name,
                'file_path'             => $file['path'],
                'file_type'             => $file['type'],
                'file_size'             => $file['size'],
                // A company's own upload is visible to it; a staff upload starts
                // internal and is shared deliberately (S5, rule 3).
                'is_internal'           => $byClient ? false : $internal,
                'created_at'            => $at,
                'updated_at'            => $at,
            ]);
        }

        return $created;
    }

    /** @param  list<array<int, mixed>>  $rows  [title, assignee, creator, priority, status, due offset, created offset] */
    private function requestTasks(LegalRequest $request, array $rows): void
    {
        foreach ($rows as [$title, $assignee, $creator, $priority, $status, $dueOffset, $createdOffset]) {
            $due = today()->addDays($dueOffset);
            $open = in_array($status, [TaskStatus::New, TaskStatus::InProgress], true);

            if ($open && $due->lt(today())) {
                throw new LogicException("Task «{$title}» contradicts tasks:update-overdue.");
            }

            $created = $this->day($createdOffset, 9, 45);

            $this->asCauser($this->staff($creator), fn () => Task::create([
                'title'            => $title,
                'legal_request_id' => $request->id,
                'case_id'          => null,
                'assigned_to'      => $this->staff($assignee)->id,
                'created_by'       => $this->staff($creator)->id,
                'priority'         => $priority->value,
                'status'           => $status->value,
                'due_date'         => $due->toDateString(),
                'reminder_days'    => 1,
                'reminder_sent_at' => $open ? $this->reminderStamp($due, 1, 7, 30) : null,
                'created_at'       => $created,
                'updated_at'       => $status === TaskStatus::Completed ? $this->notAfterNow($due->copy()->setTime(14, 0)) : $created,
            ]), $created);
        }
    }

    /**
     * LegalRequestService::convertToCase(), by hand and on its own date: open
     * the case (with the client as first party), COPY the attachments into its
     * documents — shared = NOT internal, the two flags are opposites — move the
     * request's tasks, link, and record the conversion on the timeline.
     *
     * @param  list<RequestAttachment>  $attachments
     */
    private function convert(LegalRequest $request, Carbon $at, array $attachments): void
    {
        $client = $this->client('bayan');
        $lawyer = $this->staff('lawyer');
        $court = Court::where('name', 'المحكمة التجارية')->where('city', 'الرياض')->value('id')
            ?? Court::orderBy('id')->value('id');

        /** @var LegalCase $case */
        $case = $this->asCauser($this->staff('manager'), fn () => LegalCase::create([
            'case_number'       => NumberGenerator::nextCase(),
            'client_id'         => $client->id,
            'lawyer_id'         => $lawyer->id,
            'court_id'          => $court,
            'court_division'    => 'الدائرة التجارية الأولى',
            'subject'           => 'مطالبة مورّد الخرسانة الجاهزة بالتعويض عن الإخلال بعقد التوريد',
            'type'              => 'commercial',
            'client_role'       => ClientRole::Plaintiff->value,
            'najiz_case_number' => DemoDirectory::caseNajiz('bayan_supply'),
            'description'       => 'تطالب المؤسسة المورّد بالتعويض عن تكرار مخالفة مواصفات الخرسانة الجاهزة وتأخير التوريد الذي أوقف صبّ الأسقف أسبوعين.',
            'status'            => CaseStatus::Active->value,
            'filed_at'          => $at->copy()->addDays(2)->toDateString(),
            'created_at'        => $at,
            'updated_at'        => $at,
        ]), $at);

        $this->rememberCase('bayan_supply', $case);

        foreach ([
            [$client->name, ClientRole::Plaintiff->value, $client->type, '0114567890', $lawyer->name, 'الموكّل'],
            ['شركة الخرسانة المتقدمة', 'defendant', 'company', '0112299887', null, 'المورّد المدّعى عليه.'],
        ] as [$name, $role, $type, $phone, $lawyerName, $notes]) {
            CaseParty::create([
                'case_id' => $case->id, 'name' => $name, 'role' => $role, 'type' => $type,
                'phone' => $phone, 'lawyer_name' => $lawyerName, 'notes' => $notes,
                'created_at' => $at, 'updated_at' => $at,
            ]);
        }

        CaseTeam::create([
            'case_id' => $case->id, 'user_id' => $this->staff('manager')->id, 'role_in_case' => 'مستشار مشرف',
            'assigned_at' => $at, 'created_at' => $at, 'updated_at' => $at,
        ]);

        $disk = Storage::disk(DemoFiles::DISK);
        foreach ($attachments as $attachment) {
            $target = "documents/{$case->id}/".Str::random(40).'.'.$attachment->file_type;
            $disk->copy($attachment->file_path, $target);

            Document::create([
                'case_id'               => $case->id,
                'uploaded_by'           => $attachment->uploaded_by_user_id,
                'name'                  => pathinfo($attachment->name, PATHINFO_FILENAME),
                'file_path'             => $target,
                'file_type'             => $attachment->file_type,
                'file_size'             => $attachment->file_size,
                'is_client_upload'      => $attachment->uploaded_by_client_id !== null,
                'is_shared_with_client' => ! $attachment->is_internal,
                'created_at'            => $at,
                'updated_at'            => $at,
            ]);
        }

        // Both links stay (D-14): the request is the origin, the case is where
        // the work finishes.
        // toBase(): an Eloquent update would also stamp updated_at = now.
        Task::where('legal_request_id', $request->id)->whereNull('case_id')->toBase()->update(['case_id' => $case->id]);

        $this->asCauser($this->staff('manager'), fn () => $request->update([
            'case_id'    => $case->id,
            'status'     => LegalRequestStatus::Converted->value,
            'updated_at' => $at,
        ]), $at);

        RequestComment::create([
            'legal_request_id' => $request->id,
            'author_type'      => $this->staff('manager')->getMorphClass(),
            'author_id'        => $this->staff('manager')->id,
            'body'             => 'حُوّل الطلب إلى القضية '.$case->case_number,
            'is_internal'      => false,
            'is_system'        => true,
            'created_at'       => $at,
            'updated_at'       => $at,
        ]);

        // The case carries on: its first sitting is in the diary.
        $sitting = $this->courtDay(25, 10, 0);
        $this->asCauser($this->staff('secretary'), fn () => Hearing::create([
            'case_id'          => $case->id,
            'lawyer_id'        => $lawyer->id,
            'court_id'         => $case->court_id,
            'court_division'   => $case->court_division,
            'type'             => HearingType::Preliminary->value,
            'scheduled_at'     => $sitting,
            'status'           => HearingStatus::Scheduled->value,
            'reminder_days'    => 2,
            'reminder_sent_at' => null,
            'created_at'       => $this->day(-20, 12, 0),
            'updated_at'       => $this->day(-20, 12, 0),
        ]), $this->day(-20, 12, 0));

        $created = $this->day(-10, 9, 0);
        $this->asCauser($lawyer, fn () => Task::create([
            'title'       => 'تجهيز حافظة مستندات الجلسة الأولى',
            'case_id'     => $case->id,
            'assigned_to' => $this->staff('secretary')->id,
            'created_by'  => $lawyer->id,
            'priority'    => TaskPriority::Medium->value,
            'status'      => TaskStatus::New->value,
            'due_date'    => today()->addDays(20)->toDateString(),
            'reminder_days' => 3,
            'created_at'  => $created,
            'updated_at'  => $created,
        ]), $created);
    }

    /**
     * ⭐ The point of D-08: three stages nobody types. Recomputed from the
     * linked requests by the service's own method, attributed to the person
     * whose action moved them.
     */
    private function deriveContractStages(): void
    {
        $service = app(AdvisoryContractService::class);

        foreach ($this->contracts as $contract) {
            $contract->refresh();

            if (! $contract->stage->acceptsReviewDerivation()) {
                continue;
            }

            $latest = LegalRequest::where('advisory_contract_id', $contract->id)->latest('updated_at')->first();

            if ($latest === null) {
                continue;
            }

            $at = Carbon::parse($latest->updated_at);
            $this->asCauser(User::find($latest->assigned_to), fn () => $service->deriveStage($contract), $at);

            DB::table('advisory_contracts')->where('id', $contract->id)->update(['updated_at' => $at]);
        }
    }

    /* ── Obligations ───────────────────────────────────────────────────── */

    /**
     * Statuses obey the 00:10 sweep (open ⇔ not yet due); a closed recurring
     * cycle sits beside the next one its closing generated, dated from the
     * DUE date, not the closing date (ObligationService::complete).
     */
    private function obligations(): void
    {
        $maintenance = $this->contracts['maintenance'];
        $agency      = $this->contracts['agency'];

        // [company, contract|null, responsible|null, title, type, due offset, reminder, recurrence, created offset, notes]
        $live = [
            ['rawasi', null, 'manager', 'تجديد السجل التجاري', 'license_renewal', -6, 14, ObligationRecurrence::Annual, -150, 'يحتاج التجديد إلى شهادة زكاة سارية.'],
            ['rawasi', null, 'lawyer', 'تجديد رخصة البلدية للمقر الرئيسي', 'license_renewal', 12, 14, ObligationRecurrence::Annual, -150, null],
            ['bayan', $maintenance, 'lawyer', "تجديد العقد {$maintenance->contract_number} — {$maintenance->title}", 'contract_renewal', 4, 30, ObligationRecurrence::None, -340, null],
            ['bayan', null, 'manager', 'الرد على خطاب هيئة الزكاة والضريبة والجمارك', 'regulatory_reply', 5, 7, ObligationRecurrence::None, -12, 'الخطاب يطلب إيضاحات على إقرار السنة الماضية.'],
            ['bayan', null, null, 'اجتماع الجمعية العامة العادية السنوي', 'periodic_meeting', 60, 21, ObligationRecurrence::Annual, -200, null],
            ['sanabel', null, 'lawyer', 'تجديد ترخيص المنشأة الصحية', 'license_renewal', 45, 30, ObligationRecurrence::Annual, -165, null],
            ['sanabel', null, 'lawyer', 'سداد رسوم تجديد اشتراك الضمان الصحي', 'payment_due', -2, 7, ObligationRecurrence::Annual, -160, null],
            ['ufuq', null, 'manager', 'تجديد شهادة الدفاع المدني للمصنع', 'license_renewal', 20, 30, ObligationRecurrence::Annual, -290, null],
            ['ufuq', $agency, 'lawyer', "تجديد العقد {$agency->contract_number} — {$agency->title}", 'contract_renewal', $this->offsetOf($agency->renewal_date), 30, ObligationRecurrence::None, -116, null],
        ];

        foreach ($live as [$company, $contract, $responsible, $title, $type, $due, $reminder, $recurrence, $created, $notes]) {
            $this->obligation($company, $contract, $responsible, $title, $type, today()->addDays($due), $reminder, $recurrence, $this->day($created, 10, 30), $notes);
        }

        // Closed cycles → the next cycle their closing opened.
        // [company, responsible, title, type, previous due offset, closed offset, reminder, recurrence, created offset]
        foreach ([
            ['bayan', 'manager', 'تقديم إقرار ضريبة القيمة المضافة الربعي', 'filing_submission', -63, -64, 10, ObligationRecurrence::Quarterly, -150],
            ['sanabel', 'lawyer', 'تقديم تقرير التوطين نصف السنوي', 'filing_submission', -20, -22, 14, ObligationRecurrence::SemiAnnual, -168],
            ['bayan', 'manager', 'سداد رسوم تجديد عضوية الغرفة التجارية', 'payment_due', -98, -100, 14, ObligationRecurrence::Annual, -240],
            ['rawasi', 'lawyer', 'رفع تقرير الامتثال الشهري للجهة المشرفة', 'filing_submission', -21, -22, 5, ObligationRecurrence::Monthly, -60],
        ] as [$company, $responsible, $title, $type, $prevDue, $closed, $reminder, $recurrence, $created]) {
            $previousDue = today()->addDays($prevDue);
            $closedAt    = $this->day($closed, 16, 0);

            $previous = $this->obligation($company, null, $responsible, $title, $type, $previousDue, $reminder, $recurrence, $this->day($created, 10, 30), null, ObligationStatus::Open);

            $this->asCauser($this->staff($responsible), fn () => $previous->update([
                'status'       => ObligationStatus::Done->value,
                'completed_at' => $closedAt,
                'updated_at'   => $closedAt,
            ]), $closedAt);

            $this->obligation($company, null, $responsible, $title, $type,
                $previousDue->copy()->addMonthsNoOverflow($recurrence->months()),
                $reminder, $recurrence, $closedAt, null);
        }

        // Tracked, then dropped: cancelled rather than deleted, so the record survives.
        $cancelled = $this->obligation('waha', null, 'manager', 'تجديد السجل التجاري', 'license_renewal', today()->addDays(-30), 14, ObligationRecurrence::Annual, $this->day(-200, 10, 30), 'أوقفت الشركة نشاطها مؤقتاً — طلبت عدم المتابعة.', ObligationStatus::Open);
        $this->asCauser($this->staff('manager'), fn () => $cancelled->update([
            'status' => ObligationStatus::Cancelled->value, 'updated_at' => $this->day(-40, 11, 0),
        ]), $this->day(-40, 11, 0));
    }

    private function obligation(
        string $company, ?AdvisoryContract $contract, ?string $responsible, string $title, string $type,
        Carbon $due, int $reminder, ObligationRecurrence $recurrence, Carbon $created, ?string $notes,
        ?ObligationStatus $status = null,
    ): Obligation {
        // ObligationService::create — overdue when the date has already gone by.
        $status ??= $due->copy()->startOfDay()->lt(today()) ? ObligationStatus::Overdue : ObligationStatus::Open;

        return $this->asCauser($this->staff('manager'), fn () => Obligation::create([
            'client_id'            => $this->client($company)->id,
            'advisory_contract_id' => $contract?->id,
            'responsible_user_id'  => $responsible ? $this->staff($responsible)->id : null,
            'title'                => $title,
            'type'                 => $type,
            'due_date'             => $due->toDateString(),
            'status'               => $status->value,
            'reminder_days'        => $reminder,
            // reminders:obligations runs at 07:00 for open rows inside their window.
            'reminder_sent_at'     => $this->reminderStamp($due, $reminder, 7, 0),
            'recurrence'           => $recurrence->value,
            'notes'                => $notes,
            'created_at'           => $created,
            'updated_at'           => $created,
        ]), $created);
    }

    private function offsetOf(mixed $date): int
    {
        return (int) today()->diffInDays(Carbon::parse($date)->startOfDay(), false);
    }
}
