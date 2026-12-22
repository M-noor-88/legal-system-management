<?php

namespace Database\Seeders\Demo;

use App\Domain\Cases\Services\CaseService;
use App\Domain\Cases\Services\NumberGenerator;
use App\Enums\CaseOutcome;
use App\Enums\CaseStatus;
use App\Enums\ClientAttendance;
use App\Enums\ClientRole;
use App\Enums\HearingResult;
use App\Enums\HearingStatus;
use App\Enums\HearingType;
use App\Enums\TaskPriority;
use App\Enums\TaskStatus;
use App\Models\CaseNote;
use App\Models\CaseParty;
use App\Models\CaseTeam;
use App\Models\Court;
use App\Models\Hearing;
use App\Models\HearingMinutes;
use App\Models\LegalCase;
use App\Models\Task;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use LogicException;
use RuntimeException;

/**
 * Part 2 — litigation: cases, parties, notes, teams, hearings with minutes,
 * closures and tasks.
 *
 * Builds on CoreDemoSeeder's two cases (it backdates and enriches them) and
 * opens nine more, so that:
 *
 *  - all seven case types appear, with the client as plaintiff, defendant and
 *    — through a guardianship authority — a third party beside them;
 *  - the case owner is split between the two people who can hold a case, so
 *    the account whose cases scope is «own» visibly sees fewer than the office;
 *  - the next four weeks hold real sittings (dashboard + calendar), one past
 *    sitting still awaits its minutes, and the closed cases cover won, lost and
 *    settled;
 *  - every task status obeys the nightly sweep: nothing open is past due and
 *    everything «overdue» is.
 *
 * Rows are written directly, with the side effects the services would have
 * produced written by hand — CaseService::open() adds the client as the first
 * party, minutes complete their hearing. The services themselves would stamp
 * everything "now" and queue a notification per step.
 */
class LitigationDemoSeeder extends DemoSeederPart
{
    public function run(): void
    {
        $this->enrichCoreCases();

        foreach ($this->newCases() as $spec) {
            $this->openCase($spec);
        }

        $this->tasks();

        $this->say('Litigation: 9 more cases with parties, notes, teams, hearings and minutes · '.count($this->taskRows()).' tasks');
    }

    /* ── CoreDemoSeeder's two cases ─────────────────────────────────────── */

    private function enrichCoreCases(): void
    {
        $commercial = $this->legalCase('bayan_commercial');
        $labor      = $this->legalCase('omar_labor');

        // Their rows were created "now"; give them the dates their content
        // implies. Query builder, so nothing new lands in the audit trail.
        foreach ([$commercial, $labor] as $case) {
            $filed = Carbon::parse($case->filed_at)->setTime(11, 0);

            DB::table('legal_cases')->where('id', $case->id)
                ->update(['created_at' => $filed, 'updated_at' => $filed]);

            foreach (Hearing::where('case_id', $case->id)->get() as $hearing) {
                // CoreDemoSeeder counts plain days; courts sit Sunday–Thursday.
                $at = $this->onCourtDay($hearing->scheduled_at);
                $scheduledOn = $this->scheduledOn($filed, $at);

                DB::table('hearings')->where('id', $hearing->id)->update([
                    'scheduled_at'     => $at,
                    'reminder_sent_at' => $hearing->reminder_sent_at ? $this->reminderStamp($at, $hearing->reminder_days, 8, 0) : null,
                    'created_at'       => $scheduledOn,
                    'updated_at'       => $scheduledOn,
                ]);
                $hearing->scheduled_at = $at;

                DB::table('hearing_minutes')->where('hearing_id', $hearing->id)->update([
                    'created_at' => $this->notAfterNow($hearing->scheduled_at->copy()->addHours(3)),
                    'updated_at' => $this->notAfterNow($hearing->scheduled_at->copy()->addHours(3)),
                ]);
            }

            // A postponement's minutes name the date of the sitting that follows.
            $sittings = Hearing::where('case_id', $case->id)->orderBy('scheduled_at')->get()->values();
            foreach ($sittings as $i => $hearing) {
                $next = $sittings->slice($i + 1)->first(fn (Hearing $h) => $h->status !== HearingStatus::Cancelled);

                DB::table('hearing_minutes')->where('hearing_id', $hearing->id)->whereNotNull('next_hearing_at')
                    ->update(['next_hearing_at' => $next?->scheduled_at]);
            }

            foreach (Task::where('case_id', $case->id)->get() as $task) {
                $created = $this->taskCreatedAt($task->due_date, $filed);
                DB::table('tasks')->where('id', $task->id)
                    ->update(['created_at' => $created, 'updated_at' => $created]);
            }
        }

        // CoreDemoSeeder's standalone tasks: created a fortnight before due.
        foreach (Task::whereNull('case_id')->get() as $task) {
            $created = $this->taskCreatedAt($task->due_date, $this->day(-60));
            DB::table('tasks')->where('id', $task->id)
                ->update(['created_at' => $created, 'updated_at' => $created]);
        }

        $this->refreshCase('bayan_commercial');
        $this->refreshCase('omar_labor');

        $this->clientParty($commercial);
        $this->party($commercial, 'شركة المدار للتطوير العقاري', 'defendant', 'company', '0114455667', 'مكتب العدالة للمحاماة والاستشارات', 'المالك صاحب المشروع — امتنع عن صرف المستخلصات.');
        $this->party($commercial, 'م. عبدالإله بن سعد الشهري', 'expert', 'individual', null, null, 'الخبير الحسابي المنتدب من الدائرة لمراجعة المستخلصات.');
        $this->team($commercial, 'manager', 'مستشار مشرف', -140);
        $this->team($commercial, 'secretary', 'متابعة إدارية', -140);
        $this->note($commercial, 'manager', -62, 'اتفقنا مع العميل على طلب ندب خبير حسابي لمراجعة المستخلصات، مع تجهيز جدول مقارنة بين الأعمال المنفّذة والمبالغ المصروفة.');
        $this->note($commercial, 'lawyer', -29, 'قدّم وكيل المدعى عليه دفعاً بعدم الاختصاص المكاني؛ أعددت رداً يستند إلى شرط الاختصاص الوارد في البند الثاني والعشرين من العقد.');

        $this->clientParty($labor);
        $this->party($labor, 'شركة الخليج للخدمات اللوجستية', 'defendant', 'company', '0138877665', 'مكتب الشرقية للمحاماة', 'جهة العمل السابقة للموكّل.');
        $this->note($labor, 'lawyer', -26, 'استلمنا صك الحكم، وأُبلغ الموكّل بالنتيجة وبمهلة الاعتراض، ولم يُقدَّم اعتراض من المدعى عليها.');

        // The closure note the close dialog would have captured.
        $this->asCauser($this->staff('manager'), fn () => $labor->update([
            'closing_note' => 'صدر الحكم لصالح الموكّل بكامل المطالبة، واكتسب القطعية بعد مضي مدة الاعتراض.',
            'updated_at'   => Carbon::parse($labor->closed_at)->setTime(12, 0),
        ]));
    }

    /* ── New cases ─────────────────────────────────────────────────────── */

    /**
     * In filing order, so case numbers rise with the filing date.
     *
     * @return list<array<string, mixed>>
     */
    private function newCases(): array
    {
        return [
            [
                'key' => 'waha_commercial', 'client' => 'waha', 'lawyer' => 'manager', 'opened_by' => 'secretary',
                'court' => ['المحكمة التجارية', 'جدة'], 'division' => 'الدائرة التجارية الثالثة',
                'subject' => 'مطالبة بقيمة بضاعة مرتجعة وتعويض عن فسخ عقد توزيع',
                'type' => 'commercial', 'role' => ClientRole::Plaintiff, 'filed' => 330,
                'description' => 'تطالب الشركة بإلزام الموزّع السابق بقيمة بضاعة مرتجعة لم تُسوَّ قيمتها، وبالتعويض عن فسخه عقد التوزيع قبل انتهاء مدته.',
                'parties' => [
                    ['مؤسسة الساحل للتوزيع', 'defendant', 'company', '0126655443', 'مكتب البحر الأحمر للمحاماة', 'الموزّع السابق في منطقة مكة المكرمة.'],
                ],
                'notes' => [
                    ['manager', -210, 'أُبلغ العميل بنتيجة الحكم وبمهلة الاستئناف، وقرّر عدم الاستئناف لضعف المستندات المتوفرة لديه.'],
                ],
                'hearings' => [
                    [HearingType::Preliminary, -300, 10, 0, 'completed', [HearingResult::Heard, ClientAttendance::Represented, 'قُيّدت الدعوى وتبادل الطرفان المذكرات، وطلبت الدائرة من المدعية تقديم بيان بالمرتجعات.', null, 'إعداد بيان المرتجعات مؤيداً بإشعارات الاستلام.']],
                    [HearingType::Pleading, -250, 11, 0, 'completed', [HearingResult::Heard, ClientAttendance::Represented, 'قدّم المدعى عليه ما يثبت استلام المرتجعات وتسوية قيمتها في كشف حساب ختامي.', null, 'دراسة الكشف الختامي والرد عليه.']],
                    [HearingType::Judgment, -205, 12, 30, 'completed', [HearingResult::JudgmentIssued, ClientAttendance::Represented, 'نطقت الدائرة بالحكم في الدعوى.', 'رفض الدعوى لعدم ثبوت الإخلال بعقد التوزيع.', 'إبلاغ العميل بالحكم ومهلة الاستئناف.']],
                ],
                'close' => ['outcome' => CaseOutcome::Lost, 'days' => 200, 'by' => 'manager',
                    'note' => 'رفضت الدائرة الدعوى لعدم ثبوت الإخلال، ولم يُستأنف الحكم بقرار من العميل.'],
            ],
            [
                'key' => 'ufuq_commercial', 'client' => 'ufuq', 'lawyer' => 'manager', 'opened_by' => 'manager',
                'court' => ['المحكمة التجارية', 'الدمام'], 'division' => 'الدائرة التجارية الأولى',
                'subject' => 'دعوى مطالبة بقيمة شحنات مواد خام مورّدة',
                'type' => 'commercial', 'role' => ClientRole::Defendant, 'filed' => 300,
                'description' => 'أقام المورّد دعوى يطالب فيها المصنع بقيمة شحنات مواد خام، ويدفع المصنع بأن جزءاً منها ورد معيباً ومخالفاً للمواصفات المتفق عليها.',
                'parties' => [
                    ['شركة البتروكيماويات المتحدة للتوريد', 'plaintiff', 'company', '0138811223', 'مكتب الخليج للمحاماة', 'المورّد المدّعي.'],
                ],
                'notes' => [
                    ['manager', -130, 'وافق العميل على مقترح الصلح بجدولة المبلغ على ثلاث دفعات مقابل إسقاط طلب التعويض.'],
                ],
                'hearings' => [
                    [HearingType::Preliminary, -280, 10, 0, 'completed', [HearingResult::Heard, ClientAttendance::Present, 'قُيّدت الدعوى وتبادل الطرفان المذكرات الأولية.', null, 'إعداد مذكرة جوابية تتضمن الدفع بعيوب الشحنات.']],
                    [HearingType::Pleading, -200, 11, 0, 'completed', [HearingResult::Postponed, ClientAttendance::Represented, 'عرضت الدائرة الصلح على الطرفين، فطلبا مهلة للتفاوض.', 'التأجيل لإتاحة فرصة الصلح.', 'التفاوض مع المورّد على جدولة المبلغ.']],
                    [HearingType::Judgment, -125, 12, 0, 'completed', [HearingResult::JudgmentIssued, ClientAttendance::Present, 'قدّم الطرفان محضر صلح موقّعاً منهما.', 'إثبات الصلح بين الطرفين وإنهاء الدعوى صلحاً.', 'متابعة سداد دفعات الصلح.']],
                ],
                'close' => ['outcome' => CaseOutcome::Settled, 'days' => 120, 'by' => 'manager',
                    'note' => 'انتهت القضية بصلح موثّق بجدولة المبلغ على ثلاث دفعات وإسقاط طلب التعويض.'],
            ],
            [
                'key' => 'nasser_criminal', 'client' => 'nasser', 'lawyer' => 'lawyer', 'opened_by' => 'secretary',
                'court' => ['المحكمة الجزائية', 'الرياض'], 'division' => 'الدائرة الجزائية الخامسة',
                'subject' => 'الدفاع في دعوى حق خاص بتهمة خيانة الأمانة',
                'type' => 'criminal', 'role' => ClientRole::Defendant, 'filed' => 260,
                'description' => 'يُنسب إلى الموكّل الاستيلاء على مبالغ سُلّمت إليه، ويتمسّك الدفاع بأنها سُلّمت بموجب اتفاق شراكة تجارية لا على سبيل الأمانة.',
                'parties' => [
                    ['سعد بن محمد الشهري', 'plaintiff', 'individual', '0551122334', 'مكتب النخبة للمحاماة', 'المدعي بالحق الخاص.'],
                    ['فهد بن سالم المري', 'witness', 'individual', null, null, 'شاهد الدفاع على اتفاق الشراكة.'],
                ],
                'team'  => [['manager', 'مستشار مشرف', -255]],
                'notes' => [
                    ['lawyer', -150, 'شهادة الشاهد تؤكد أن المبالغ سُلّمت بموجب اتفاق شراكة لا أمانة، وهو ما ينفي الركن المادي للجريمة.'],
                ],
                'hearings' => [
                    [HearingType::Preliminary, -240, 9, 0, 'completed', [HearingResult::Heard, ClientAttendance::Present, 'تُليت لائحة الدعوى وأنكر الموكّل ما نُسب إليه.', null, 'إعداد مذكرة الدفاع وحصر الشهود.']],
                    [HearingType::Pleading, -170, 10, 0, 'completed', [HearingResult::Postponed, ClientAttendance::Absent, 'تخلّف الشاهد عن الحضور، فقررت الدائرة إعادة تبليغه.', 'التأجيل لسماع الشهادة.', 'التأكد من تبليغ الشاهد بموعد الجلسة.']],
                    [HearingType::Pleading, -110, 10, 0, 'completed', [HearingResult::Reserved, ClientAttendance::Present, 'استمعت الدائرة لشهادة الشاهد وللمرافعة الختامية، وحجزت القضية للحكم.', null, 'انتظار النطق بالحكم.']],
                    [HearingType::Judgment, -65, 12, 0, 'completed', [HearingResult::JudgmentIssued, ClientAttendance::Present, 'نطقت الدائرة بالحكم.', 'عدم إدانة المدعى عليه ورفض دعوى الحق الخاص.', 'استلام صك الحكم ومتابعة اكتسابه القطعية.']],
                ],
                'close' => ['outcome' => CaseOutcome::Won, 'days' => 60, 'by' => 'manager',
                    'note' => 'صدر الحكم بعدم إدانة الموكّل ورفض دعوى الحق الخاص.'],
            ],
            [
                'key' => 'rawasi_realestate', 'client' => 'rawasi', 'lawyer' => 'manager', 'opened_by' => 'secretary',
                'court' => ['المحكمة العامة', 'الرياض'], 'division' => 'الدائرة العقارية الثانية',
                'subject' => 'دعوى إخلاء وحدات تجارية ومطالبة بأجرة متأخرة',
                'type' => 'real_estate', 'role' => ClientRole::Plaintiff, 'filed' => 150,
                'description' => 'تطالب الشركة المؤجِّرة بإخلاء ثلاث وحدات تجارية في مجمّع الياسمين وإلزام المستأجر بأجرة أربعة أقساط متأخرة.',
                'parties' => [
                    ['مؤسسة الواجهة الذهبية للتجارة', 'defendant', 'company', '0117766554', null, 'المستأجر.'],
                ],
                'team'  => [['lawyer', 'محامٍ مساعد', -145]],
                'notes' => [
                    ['manager', -110, 'المستأجر متأخر عن سداد أربعة أقساط؛ وُجّه إليه إنذار رسمي قبل رفع الدعوى دون استجابة.'],
                ],
                'hearings' => [
                    [HearingType::Preliminary, -120, 9, 30, 'completed', [HearingResult::Heard, ClientAttendance::Present, 'افتُتحت الجلسة بحضور وكيل المدعية وغياب المدعى عليها رغم تبلّغها، وقررت الدائرة السير في الدعوى.', null, 'تقديم كشف حساب الأجرة المتأخرة مصدّقاً.']],
                    [HearingType::Pleading, -60, 10, 0, 'completed', [HearingResult::Postponed, ClientAttendance::Represented, 'حضرت المدعى عليها وطلبت مهلة للصلح، فمنحتها الدائرة مهلة أخيرة.', 'تأجيل الجلسة لإتاحة فرصة الصلح.', 'متابعة مقترح الصلح مع وكيل المستأجر.']],
                    [HearingType::Pleading, 9, 10, 30, 'scheduled', null, 2],
                ],
            ],
            [
                'key' => 'khalid_inheritance', 'client' => 'khalid', 'lawyer' => 'manager', 'opened_by' => 'secretary',
                'court' => ['محكمة الأحوال الشخصية', 'الرياض'], 'division' => 'الدائرة الثالثة',
                'subject' => 'دعوى قسمة تركة عقارية بين الورثة',
                'type' => 'personal_status', 'role' => ClientRole::Plaintiff, 'filed' => 120,
                'description' => 'يطلب الموكّل بصفته وكيلاً عن أغلب الورثة قسمة تركة مورّثهم المكوّنة من ثلاثة عقارات وأسهم مدرجة، مع حفظ نصيب وارث قاصر.',
                'parties' => [
                    ['عبدالعزيز بن فهد العتيبي', 'defendant', 'individual', '0509988776', null, 'أحد الورثة — يعترض على تقييم أحد العقارات.'],
                    ['هيئة الولاية على أموال القاصرين', 'third_party', 'government', null, null, 'أُدخلت لحفظ نصيب الوارث القاصر.'],
                ],
                'team'  => [['lawyer', 'محامٍ مساعد', -118], ['secretary', 'متابعة إدارية', -118]],
                'notes' => [
                    ['manager', -90, 'حُصرت التركة: ثلاثة عقارات في الرياض وأسهم مدرجة. أحد الورثة قاصر، لذلك طُلب إدخال هيئة الولاية.'],
                ],
                'hearings' => [
                    [HearingType::Preliminary, -100, 9, 0, 'completed', [HearingResult::Heard, ClientAttendance::Present, 'حضر الورثة وأقرّوا بحصر الإرث، واعترض أحدهم على تقييم أحد العقارات.', null, 'طلب ندب مقيّم عقاري معتمد.']],
                    [HearingType::Pleading, -45, 10, 0, 'completed', [HearingResult::Postponed, ClientAttendance::Present, 'وردت إفادة هيئة الولاية بشأن نصيب القاصر، وطلب أحد الورثة مهلة لتقديم اعتراضه على تقرير التقييم.', 'التأجيل لتقديم الاعتراض على تقرير التقييم.', 'الرد على اعتراض الوارث على التقييم.']],
                    [HearingType::Pleading, 1, 9, 30, 'scheduled', null, 1],
                ],
            ],
            [
                'key' => 'rawasi_admin', 'client' => 'rawasi', 'lawyer' => 'lawyer', 'opened_by' => 'manager',
                'court' => ['المحكمة الإدارية', 'الرياض'], 'division' => 'الدائرة الإدارية الرابعة',
                'subject' => 'الطعن في قرار إيقاف رخصة بناء مشروع سكني',
                'type' => 'administrative', 'role' => ClientRole::Plaintiff, 'filed' => 95,
                'description' => 'تطعن الشركة في قرار الأمانة بإيقاف رخصة البناء لمشروعها السكني، لصدوره دون إشعار مسبق ودون تمكينها من تصحيح الملاحظات.',
                'parties' => [
                    ['أمانة منطقة الرياض', 'defendant', 'government', null, null, 'الجهة مصدرة القرار.'],
                ],
                'team'  => [['manager', 'مستشار مشرف', -94]],
                'notes' => [
                    ['lawyer', -80, 'قرار الإيقاف صدر دون إشعار مسبق للشركة؛ ستركّز اللائحة على عيب الشكل والإجراءات.'],
                    ['manager', -20, 'يُقترح طلب وقف تنفيذ القرار مؤقتاً لحين الفصل في الدعوى، لتجنّب تعطّل المقاولين.'],
                ],
                'hearings' => [
                    [HearingType::Preliminary, -50, 11, 0, 'completed', [HearingResult::Heard, ClientAttendance::Represented, 'نظرت الدائرة في الدعوى وطلبت من الجهة المدعى عليها تقديم مذكرة بأسباب القرار.', null, 'الاطلاع على مذكرة الأمانة والرد عليها.']],
                    // Sat, but nobody has recorded what happened yet — the
                    // «بانتظار المحضر» state the hearings screen exists to catch.
                    [HearingType::Pleading, -3, 9, 0, 'scheduled', null, 1],
                ],
            ],
            [
                'key' => 'sanabel_labor', 'client' => 'sanabel', 'lawyer' => 'lawyer', 'opened_by' => 'secretary',
                'court' => ['المحكمة العمالية', 'جدة'], 'division' => 'الدائرة العمالية الثانية',
                'subject' => 'دعوى عمالية مقامة من موظفة سابقة للمطالبة ببدل ساعات عمل إضافية',
                'type' => 'labor', 'role' => ClientRole::Defendant, 'filed' => 70,
                'description' => 'تطالب موظفة تمريض سابقة ببدل ساعات عمل إضافية عن سنتين، وتتمسّك المجموعة بأن جداول المناوبات لم تتجاوز ساعات العمل النظامية.',
                'parties' => [
                    ['هيفاء بنت عبدالله الزهراني', 'plaintiff', 'individual', '0561239876', null, 'الموظفة المدّعية.'],
                ],
                'team'  => [['secretary', 'متابعة إدارية', -68]],
                'notes' => [
                    ['lawyer', -55, 'طلبنا من الموارد البشرية في المجموعة كشوف الحضور والانصراف لآخر سنتين لإثبات عدم وجود ساعات إضافية غير مدفوعة.'],
                ],
                'hearings' => [
                    [HearingType::Preliminary, -40, 9, 0, 'completed', [HearingResult::Postponed, ClientAttendance::Represented, 'حضر وكيل المدعى عليها وطلب مهلة لتقديم كشوف الدوام، فأجابته الدائرة.', 'التأجيل لتقديم المستندات.', 'تجهيز كشوف الحضور والانصراف ومسيّرات الرواتب.']],
                    [HearingType::Pleading, -12, 10, 0, 'completed', [HearingResult::Heard, ClientAttendance::Represented, 'قُدّمت كشوف الدوام ومسيّرات الرواتب، وطلبت المدعية مهلة للرد عليها.', null, 'الاستعداد للتعقيب على رد المدعية.']],
                    [HearingType::Pleading, 16, 9, 30, 'scheduled', null, 1],
                ],
            ],
            [
                'key' => 'ufuq_execution', 'client' => 'ufuq', 'lawyer' => 'lawyer', 'opened_by' => 'secretary',
                'court' => ['المحكمة العامة', 'الدمام'], 'division' => 'دائرة التنفيذ',
                'subject' => 'طلب تنفيذ حكم نهائي بإلزام عميل بسداد قيمة فواتير متأخرة',
                'type' => 'execution', 'role' => ClientRole::Plaintiff, 'filed' => 45,
                'description' => 'طلب تنفيذ حكم نهائي صادر لصالح المصنع بإلزام أحد عملائه بسداد قيمة فواتير توريد متأخرة بمبلغ 450,000 ريال.',
                'parties' => [
                    ['مؤسسة الريان للبلاستيك', 'defendant', 'company', '0138844556', null, 'المنفّذ ضده.'],
                ],
                'notes' => [
                    ['lawyer', -18, 'صدر أمر التنفيذ، وجارٍ متابعة الإفصاح عن أرصدة المنفّذ ضده لدى البنوك.'],
                ],
                'hearings' => [
                    [HearingType::Execution, -20, 10, 0, 'completed', [HearingResult::Heard, ClientAttendance::Represented, 'نظرت دائرة التنفيذ في الطلب وتحققت من نهائية السند التنفيذي.', 'إصدار أمر التنفيذ وإلزام المنفّذ ضده بالسداد خلال خمسة أيام.', 'متابعة الإفصاح عن الأموال وطلب الحجز.']],
                    [HearingType::Execution, 2, 10, 30, 'scheduled', null, 1],
                ],
            ],
            [
                'key' => 'sara_labor', 'client' => 'sara', 'lawyer' => 'lawyer', 'opened_by' => 'secretary',
                'court' => ['المحكمة العمالية', 'الدمام'], 'division' => 'الدائرة العمالية الثانية',
                'subject' => 'دعوى إنهاء غير مشروع لعقد العمل والمطالبة بالتعويض',
                'type' => 'labor', 'role' => ClientRole::Plaintiff, 'filed' => 35,
                'description' => 'تطالب الموكّلة بالتعويض عن إنهاء عقد عملها دون سبب مشروع، وبأجر شهرين متأخرين ومكافأة نهاية الخدمة.',
                'parties' => [
                    ['شركة نماء للتقنية', 'defendant', 'company', '0138800990', null, 'جهة العمل.'],
                ],
                'team'  => [['manager', 'مستشار مشرف', -34]],
                'notes' => [
                    ['lawyer', -30, 'لدى الموكّلة خطاب إنهاء خدمات لا يتضمّن سبباً مشروعاً؛ التعويض المطالب به يُحسب وفق نظام العمل.'],
                ],
                'hearings' => [
                    [HearingType::Preliminary, 6, 11, 0, 'scheduled', null, 2],
                ],
            ],
        ];
    }

    /** @param  array<string, mixed>  $spec */
    private function openCase(array $spec): void
    {
        $filed  = $this->day(-$spec['filed'], 11, 0);
        $client = $this->client($spec['client']);
        $lawyer = $this->staff($spec['lawyer']);

        /** @var LegalCase $case */
        $case = $this->asCauser($this->staff($spec['opened_by']), fn () => LegalCase::create([
            'case_number'       => NumberGenerator::nextCase(),
            'client_id'         => $client->id,
            'lawyer_id'         => $lawyer->id,
            'court_id'          => $this->courtId(...$spec['court']),
            'court_division'    => $spec['division'],
            'subject'           => $spec['subject'],
            'type'              => $spec['type'],
            'client_role'       => $spec['role']->value,
            'najiz_case_number' => DemoDirectory::caseNajiz($spec['key']),
            'description'       => $spec['description'],
            'status'            => CaseStatus::Active->value,
            'filed_at'          => $filed->toDateString(),
            'created_at'        => $filed,
            'updated_at'        => $filed,
        ]));

        $case->setRelation('client', $client)->setRelation('lawyer', $lawyer);
        $this->rememberCase($spec['key'], $case);

        $this->clientParty($case);
        foreach ($spec['parties'] as [$name, $role, $type, $phone, $lawyerName, $notes]) {
            $this->party($case, $name, $role, $type, $phone, $lawyerName, $notes);
        }

        foreach ($spec['team'] ?? [] as [$member, $roleInCase, $offset]) {
            $this->team($case, $member, $roleInCase, $offset);
        }

        foreach ($spec['notes'] as [$author, $offset, $content]) {
            $this->note($case, $author, $offset, $content);
        }

        $this->hearings($case, $lawyer, $spec['hearings'], $filed);

        if (isset($spec['close'])) {
            $close = $spec['close'];
            $closedAt = $this->day(-$close['days'], 12, 0);

            $this->asCauser($this->staff($close['by']), fn () => $case->update([
                'status'       => CaseStatus::Closed->value,
                'outcome'      => $close['outcome']->value,
                'closing_note' => $close['note'],
                'closed_at'    => $closedAt->toDateString(),
                'updated_at'   => $closedAt,
            ]));
        }
    }

    /**
     * @param  list<array<int, mixed>>  $rows  [type, offset, hour, minute, status, minutes|null, reminderDays?]
     */
    private function hearings(LegalCase $case, User $lawyer, array $rows, Carbon $filed): void
    {
        // Dates first: a postponement's minutes name the NEXT sitting's date.
        $dates = array_map(fn (array $row) => $this->courtDay($row[1], $row[2], $row[3]), $rows);

        foreach ($rows as $i => $row) {
            [$type, , , , $status] = $row;
            $minutes      = $row[5] ?? null;
            $reminderDays = $row[6] ?? 1;
            $at           = $dates[$i];

            if ($status === 'scheduled' && $minutes !== null) {
                throw new LogicException('A scheduled hearing cannot carry minutes.');
            }

            $scheduledOn = $this->scheduledOn($filed, $at);

            $hearing = $this->asCauser($this->staff('secretary'), fn () => Hearing::create([
                'case_id'          => $case->id,
                'lawyer_id'        => $lawyer->id,
                'court_id'         => $case->court_id,
                'court_division'   => $case->court_division,
                'type'             => $type->value,
                'scheduled_at'     => $at,
                'status'           => HearingStatus::from($status)->value,
                'reminder_days'    => $reminderDays,
                // The reminder job runs at 08:00 on the first day of the window.
                'reminder_sent_at' => $this->reminderStamp($at, $reminderDays, 8, 0),
                'created_at'       => $scheduledOn,
                'updated_at'       => $scheduledOn,
            ]));

            if ($minutes === null) {
                continue;
            }

            [$result, $attendance, $proceedings, $decision, $nextAction] = $minutes;
            $recorded = $this->notAfterNow($at->copy()->addHours(3));

            HearingMinutes::create([
                'hearing_id'        => $hearing->id,
                'result'            => $result->value,
                'client_attendance' => $attendance->value,
                'proceedings'       => $proceedings,
                'court_decision'    => $decision,
                'next_action'       => $nextAction,
                // The form requires the next date for a postponement.
                'next_hearing_at'   => $result === HearingResult::Postponed ? ($dates[$i + 1] ?? null) : null,
                'created_at'        => $recorded,
                'updated_at'        => $recorded,
            ]);
        }
    }

    /* ── Tasks ─────────────────────────────────────────────────────────── */

    /**
     * [title, case key|null, assignee, creator, priority, status, due offset, created offset, reminder days]
     *
     * @return list<array<int, mixed>>
     */
    private function taskRows(): array
    {
        return [
            ['إعداد كشف حساب الأجرة المتأخرة مصدّقاً', 'rawasi_realestate', 'secretary', 'manager', TaskPriority::Medium, TaskStatus::Completed, -115, -118, 1],
            ['متابعة مقترح الصلح مع وكيل المستأجر', 'rawasi_realestate', 'manager', 'manager', TaskPriority::High, TaskStatus::InProgress, 7, -55, 2],
            ['إعداد مذكرة الرد على دفوع الأمانة', 'rawasi_admin', 'lawyer', 'manager', TaskPriority::High, TaskStatus::InProgress, 4, -45, 2],
            ['تسجيل محضر جلسة المرافعة الأخيرة', 'rawasi_admin', 'lawyer', 'lawyer', TaskPriority::High, TaskStatus::New, 1, -2, 1],
            ['تجهيز كشوف الحضور ومسيّرات الرواتب', 'sanabel_labor', 'secretary', 'lawyer', TaskPriority::Medium, TaskStatus::Completed, -42, -50, 1],
            ['إعداد مذكرة التعقيب على رد المدعية', 'sanabel_labor', 'lawyer', 'lawyer', TaskPriority::High, TaskStatus::New, 12, -10, 2],
            ['متابعة سداد الدفعة الأخيرة من مبلغ الصلح', 'ufuq_commercial', 'accountant', 'manager', TaskPriority::Medium, TaskStatus::Completed, -60, -120, 3],
            ['طلب الإفصاح عن أرصدة المنفّذ ضده', 'ufuq_execution', 'lawyer', 'lawyer', TaskPriority::High, TaskStatus::Completed, -15, -19, 1],
            ['متابعة الحجز على حسابات المنفّذ ضده', 'ufuq_execution', 'lawyer', 'manager', TaskPriority::High, TaskStatus::Overdue, -2, -14, 1],
            ['الرد على اعتراض الوارث على تقرير التقييم', 'khalid_inheritance', 'manager', 'manager', TaskPriority::High, TaskStatus::InProgress, 0, -40, 1],
            ['تجهيز صور صكوك العقارات للجلسة', 'khalid_inheritance', 'secretary', 'manager', TaskPriority::Medium, TaskStatus::Overdue, -3, -20, 1],
            ['إعداد لائحة الدعوى العمالية', 'sara_labor', 'lawyer', 'lawyer', TaskPriority::High, TaskStatus::Completed, -33, -37, 1],
            ['تجهيز حافظة مستندات الجلسة الأولى', 'sara_labor', 'secretary', 'lawyer', TaskPriority::Medium, TaskStatus::New, 4, -6, 2],
            ['استلام صك الحكم ومتابعة اكتسابه القطعية', 'nasser_criminal', 'secretary', 'lawyer', TaskPriority::Low, TaskStatus::Completed, -40, -62, 1],
            ['أرشفة ملف القضية', 'waha_commercial', 'secretary', 'manager', TaskPriority::Low, TaskStatus::Completed, -190, -198, 1],
            ['تحديث سجل المواعيد النظامية للعملاء', null, 'secretary', 'manager', TaskPriority::Medium, TaskStatus::InProgress, 5, -4, 1],
            ['مراجعة الفواتير المتأخرة والتواصل مع العملاء', null, 'accountant', 'manager', TaskPriority::High, TaskStatus::InProgress, 2, -6, 1],
            ['إعداد المطابقة البنكية للشهر الماضي', null, 'accountant', 'accountant', TaskPriority::Medium, TaskStatus::New, 8, -2, 2],
            ['تجديد وثيقة التأمين ضد الأخطاء المهنية', null, 'manager', 'admin', TaskPriority::Medium, TaskStatus::New, 20, -5, 7],
            ['مراجعة صلاحيات المستخدمين الربع سنوية', null, 'admin', 'admin', TaskPriority::Low, TaskStatus::New, 14, -1, 3],
            ['تحديث بيانات المكتب في منصة ناجز', null, 'secretary', 'manager', TaskPriority::Low, TaskStatus::Overdue, -4, -12, 1],
        ];
    }

    private function tasks(): void
    {
        foreach ($this->taskRows() as [$title, $caseKey, $assignee, $creator, $priority, $status, $dueOffset, $createdOffset, $reminderDays]) {
            $due = today()->addDays($dueOffset);

            // The nightly sweep's invariant, held here rather than hoped for.
            $open = in_array($status, [TaskStatus::New, TaskStatus::InProgress], true);
            if (($open && $due->lt(today())) || ($status === TaskStatus::Overdue && ! $due->lt(today()))) {
                throw new LogicException("Task «{$title}» contradicts tasks:update-overdue.");
            }

            $created = $this->day($createdOffset, 9, 15);
            $updated = $status === TaskStatus::Completed
                ? $this->notAfterNow($due->copy()->setTime(14, 0))
                : $created;

            $this->asCauser($this->staff($creator), fn () => Task::create([
                'title'            => $title,
                'case_id'          => $caseKey ? $this->legalCase($caseKey)->id : null,
                'assigned_to'      => $this->staff($assignee)->id,
                'created_by'       => $this->staff($creator)->id,
                'priority'         => $priority->value,
                'status'           => $status->value,
                'due_date'         => $due->toDateString(),
                'reminder_days'    => $reminderDays,
                // reminders:tasks runs at 07:30 and skips completed tasks.
                'reminder_sent_at' => $status === TaskStatus::Completed
                    ? null
                    : $this->reminderStamp($due, $reminderDays, 7, 30),
                'created_at'       => $created,
                'updated_at'       => $updated,
            ]));
        }
    }

    /* ── Building blocks ───────────────────────────────────────────────── */

    /**
     * The firm's own client as the first party — exactly what
     * CaseService::open() writes for every case opened through the UI.
     */
    private function clientParty(LegalCase $case): void
    {
        $client = $case->client;

        $this->party(
            $case,
            CaseService::clientName($client),
            $case->client_role,
            $client->type,
            $this->localPhone($client->phone),
            $case->lawyer?->name,
            'الموكّل',
        );
    }

    private function party(LegalCase $case, string $name, string $role, string $type, ?string $phone, ?string $lawyerName, ?string $notes): void
    {
        $at = Carbon::parse($case->created_at)->addMinutes(20);

        CaseParty::create([
            'case_id'     => $case->id,
            'name'        => $name,
            'role'        => $role,
            'type'        => $type,
            'phone'       => $phone,
            'lawyer_name' => $lawyerName,
            'notes'       => $notes,
            'created_at'  => $at,
            'updated_at'  => $at,
        ]);
    }

    private function team(LegalCase $case, string $member, string $roleInCase, int $offset): void
    {
        $at = $this->day($offset, 12, 0);

        CaseTeam::create([
            'case_id'      => $case->id,
            'user_id'      => $this->staff($member)->id,
            'role_in_case' => $roleInCase,
            'assigned_at'  => $at,
            'created_at'   => $at,
            'updated_at'   => $at,
        ]);
    }

    private function note(LegalCase $case, string $author, int $offset, string $content): void
    {
        $at = $this->day($offset, 13, 20);

        CaseNote::create([
            'case_id'    => $case->id,
            'user_id'    => $this->staff($author)->id,
            'content'    => $content,
            'created_at' => $at,
            'updated_at' => $at,
        ]);
    }

    /** CaseService::localPhone(), verbatim: the party column holds 10 digits. */
    private function localPhone(?string $phone): ?string
    {
        if (! $phone) {
            return null;
        }

        $digits = preg_replace('/\D/', '', $phone);

        if (str_starts_with($digits, '966')) {
            $digits = '0'.substr($digits, 3);
        }

        return strlen($digits) === 10 ? $digits : null;
    }

    /** The same moment moved off a Friday/Saturday — back if past, forward if not. */
    private function onCourtDay(Carbon $at): Carbon
    {
        $at = $at->copy();
        $past = $at->lt(now());

        while ($at->isFriday() || $at->isSaturday()) {
            $past ? $at->subDay() : $at->addDay();
        }

        return $at;
    }

    /** When a sitting was put in the diary: ~3 weeks ahead, never before filing, never in the future. */
    private function scheduledOn(Carbon $filed, Carbon $at): Carbon
    {
        $on = $at->copy()->subDays(24)->setTime(12, 10);

        if ($on->lt($filed)) {
            $on = $filed->copy()->addHours(2);
        }

        return $this->notAfterNow($on);
    }

    private function taskCreatedAt(mixed $due, Carbon $floor): Carbon
    {
        $created = Carbon::parse($due)->subDays(12)->setTime(9, 0);

        if ($created->lt($floor)) {
            $created = $floor->copy()->addHour();
        }

        return $this->notAfterNow($created);
    }

    private function refreshCase(string $key): void
    {
        $this->rememberCase($key, $this->legalCase($key)->refresh()->load('client', 'lawyer'));
    }

    /**
     * The court a case sits in — falling back to the same court elsewhere, then
     * to any court, exactly as CoreDemoSeeder does: `court_id` is NOT NULL.
     */
    private function courtId(string $name, string $city): int
    {
        $id = Court::where('name', $name)->where('city', $city)->value('id')
            ?? Court::where('name', $name)->value('id')
            ?? Court::orderBy('id')->value('id');

        if ($id === null) {
            throw new RuntimeException('LitigationDemoSeeder: no courts found — run CourtsSeeder first.');
        }

        return (int) $id;
    }
}
