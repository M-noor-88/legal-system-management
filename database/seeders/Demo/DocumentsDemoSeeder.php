<?php

namespace Database\Seeders\Demo;

use App\Models\Document;
use App\Models\LegalCase;
use Illuminate\Support\Carbon;

/**
 * Part 3 — the case documents library, with a real file behind every row.
 *
 * The flags follow the two upload paths exactly:
 *
 *  - staff upload (DocumentController::store): `uploaded_by` set, NOT shared —
 *    sharing is a deliberate second step, so most office drafts stay private;
 *  - portal upload (PortalDocumentController::store): `uploaded_by = null`,
 *    `is_client_upload = true`, `is_shared_with_client = true`. Only the two
 *    clients with a portal login can have these.
 *
 * Names carry no extension: DocumentController::download appends `.{file_type}`.
 */
class DocumentsDemoSeeder extends DemoSeederPart
{
    private const CLIENT = 'client';

    public function run(): void
    {
        $files = new DemoFiles;
        $count = 0;

        foreach ($this->library() as $caseKey => $documents) {
            $case = $this->legalCase($caseKey)->loadMissing('client', 'court');

            foreach ($documents as [$name, $format, $uploader, $shared, $offset, $paragraphs]) {
                $stored = $format === 'docx'
                    ? $files->docx("documents/{$case->id}", $name, $paragraphs)
                    : $files->pdf("documents/{$case->id}", $name, $this->meta($case), $paragraphs);

                $byClient = $uploader === self::CLIENT;
                $at = $this->notAfterNow($this->day($offset, 11, 40));

                Document::create([
                    'case_id'               => $case->id,
                    'uploaded_by'           => $byClient ? null : $this->staff($uploader)->id,
                    'name'                  => $name,
                    'file_path'             => $stored['path'],
                    'file_type'             => $stored['type'],
                    'file_size'             => $stored['size'],
                    'is_client_upload'      => $byClient,
                    'is_shared_with_client' => $byClient || $shared,
                    'created_at'            => $at,
                    'updated_at'            => $at,
                ]);

                $count++;
            }
        }

        $this->say("Documents: {$count} case documents, each with a real downloadable file");
    }

    /** @return array<string, string> */
    private function meta(LegalCase $case): array
    {
        return [
            'رقم القضية'  => $case->case_number,
            'رقم ناجز'    => (string) $case->najiz_case_number,
            'المحكمة'     => trim(($case->court?->name ?? '').' — '.($case->court?->city ?? ''), ' —'),
            'الدائرة'     => (string) $case->court_division,
            'الموكّل'     => $case->client->company_name ?: $case->client->name,
            'تاريخ القيد' => Carbon::parse($case->filed_at)->format('Y/m/d'),
        ];
    }

    /**
     * case key => [name, pdf|docx, uploader key|'client', shared with client, day offset, body]
     *
     * @return array<string, list<array<int, mixed>>>
     */
    private function library(): array
    {
        return [
            'bayan_commercial' => [
                ['صحيفة الدعوى', 'pdf', 'lawyer', true, -148, [
                    'تتقدّم المؤسسة المدّعية بهذه الصحيفة للمطالبة بإلزام المدّعى عليها بصرف مستخلصات أعمال منفّذة بموجب عقد المقاولة المبرم بين الطرفين.',
                    'الطلبات: إلزام المدّعى عليها بصرف قيمة المستخلصات المستحقة، والتعويض عن تعطّل المعدات نتيجة التأخر في الصرف.',
                ]],
                ['وكالة شرعية للمكتب', 'pdf', self::CLIENT, true, -149, [
                    'وكالة صادرة إلكترونياً تخوّل المكتب الترافع والمدافعة وتقديم الطلبات واستلام صكوك الأحكام نيابةً عن الموكّل.',
                ]],
                ['عقد المقاولة محل النزاع', 'pdf', self::CLIENT, true, -149, [
                    'نسخة من عقد المقاولة الموقّع بين الطرفين، متضمّناً جدول المستخلصات ومواعيد صرفها وشرط الاختصاص القضائي.',
                ]],
                ['جدول المستخلصات المستحقة', 'pdf', 'secretary', true, -60, [
                    'بيان تفصيلي بالمستخلصات المنفّذة وتواريخ تقديمها والمبالغ المصروفة والمتبقية، مؤيداً بمحاضر الاستلام.',
                ]],
                ['مذكرة الرد على الدفع بعدم الاختصاص', 'docx', 'lawyer', false, -28, [
                    'يتمسّك المدّعى عليه بعدم الاختصاص المكاني، والثابت أن العقد تضمّن شرطاً صريحاً يحدّد اختصاص محاكم مدينة الرياض.',
                    'لذلك نطلب رفض الدفع والسير في نظر الدعوى.',
                ]],
                ['ملاحظات على تقرير الخبير الحسابي (مسودة داخلية)', 'pdf', 'manager', false, -9, [
                    'ملاحظات أولية على تقرير الخبير: أغفل التقرير المستخلص الخامس رغم وجود محضر استلام موقّع.',
                ]],
            ],
            'omar_labor' => [
                ['صحيفة الدعوى العمالية', 'pdf', 'lawyer', true, -330, [
                    'يطالب المدّعي بمكافأة نهاية الخدمة وبدل الإجازات غير المستنفدة عن مدة خدمته لدى المدّعى عليها.',
                ]],
                ['صورة الهوية الوطنية', 'pdf', self::CLIENT, true, -334, [
                    'صورة من الهوية الوطنية للموكّل أرفقها عبر بوابة العملاء.',
                ]],
                ['مذكرة احتساب مكافأة نهاية الخدمة', 'docx', 'lawyer', false, -105, [
                    'احتساب المكافأة على أساس آخر أجر فعلي، مع بيان مدة الخدمة وبدل الإجازات المستحق.',
                ]],
                ['صك الحكم', 'pdf', 'lawyer', true, -27, [
                    'حكمت الدائرة بإلزام المدّعى عليها بأن تدفع للمدّعي مكافأة نهاية الخدمة وبدل الإجازات المطالب بهما.',
                ]],
            ],
            'rawasi_realestate' => [
                ['عقد الإيجار الموحّد', 'pdf', 'manager', false, -150, [
                    'عقد إيجار ثلاث وحدات تجارية في مجمّع الياسمين لمدة ثلاث سنوات بأجرة سنوية تُدفع على أربعة أقساط.',
                ]],
                ['الإنذار الموجّه للمستأجر', 'pdf', 'manager', false, -151, [
                    'إنذار رسمي بسداد الأقساط المتأخرة خلال خمسة عشر يوماً وإلا اتُّخذت الإجراءات النظامية للإخلاء.',
                ]],
                ['كشف حساب الأجرة المتأخرة', 'pdf', 'secretary', false, -115, [
                    'كشف مصدّق بالأقساط المستحقة وغير المسددة منذ بداية السنة الإيجارية.',
                ]],
            ],
            'rawasi_admin' => [
                ['لائحة الطعن', 'pdf', 'lawyer', false, -94, [
                    'تطعن الشركة في قرار إيقاف رخصة البناء لصدوره دون إشعار مسبق ودون تمكينها من تصحيح الملاحظات، وهو عيب في الشكل والإجراءات.',
                ]],
                ['قرار إيقاف الرخصة', 'pdf', 'secretary', false, -94, [
                    'صورة القرار محل الطعن كما بُلّغت به الشركة.',
                ]],
                ['مذكرة الرد على مذكرة الأمانة (مسودة)', 'docx', 'lawyer', false, -10, [
                    'تستند مذكرة الأمانة إلى ملاحظات فنية لم تُبلَّغ بها الشركة قبل صدور القرار.',
                ]],
            ],
            'sanabel_labor' => [
                ['المذكرة الجوابية', 'docx', 'lawyer', false, -60, [
                    'تنفي المجموعة استحقاق المدّعية لبدل ساعات إضافية، إذ لم تتجاوز جداول مناوباتها ساعات العمل النظامية.',
                ]],
                ['كشوف الحضور والانصراف', 'pdf', 'secretary', false, -42, [
                    'كشوف الحضور والانصراف للمدّعية عن آخر أربعة وعشرين شهراً كما وردت من نظام الموارد البشرية.',
                ]],
            ],
            'ufuq_commercial' => [
                ['مذكرة جوابية بعيوب الشحنات', 'pdf', 'manager', false, -270, [
                    'يدفع المصنع بأن ثلاث شحنات وردت مخالفة للمواصفات المتفق عليها، ويطلب خصم قيمتها من المطالبة.',
                ]],
                ['محضر الصلح الموقّع', 'pdf', 'manager', false, -125, [
                    'اتفق الطرفان على جدولة المبلغ المتفق عليه على ثلاث دفعات، وتنازل المدّعي عن طلب التعويض.',
                ]],
            ],
            'ufuq_execution' => [
                ['طلب التنفيذ', 'pdf', 'lawyer', false, -45, [
                    'طلب تنفيذ الحكم النهائي القاضي بإلزام المنفّذ ضده بسداد قيمة فواتير التوريد المتأخرة.',
                ]],
                ['أمر التنفيذ', 'pdf', 'lawyer', false, -19, [
                    'أمر صادر من دائرة التنفيذ بإلزام المنفّذ ضده بالسداد خلال خمسة أيام من تاريخ الإبلاغ.',
                ]],
            ],
            'khalid_inheritance' => [
                ['صك حصر الورثة', 'pdf', 'secretary', false, -119, [
                    'صك حصر ورثة المتوفى، ويتضمّن وارثاً قاصراً تحت ولاية الهيئة.',
                ]],
                ['تقرير التقييم العقاري', 'pdf', 'manager', false, -60, [
                    'تقرير مقيّم معتمد لقيمة العقارات الثلاثة محل القسمة بأسعار السوق الحالية.',
                ]],
            ],
            'sara_labor' => [
                ['لائحة الدعوى', 'pdf', 'lawyer', false, -33, [
                    'تطالب المدّعية بالتعويض عن إنهاء عقد عملها دون سبب مشروع، وبأجر شهرين متأخرين ومكافأة نهاية الخدمة.',
                ]],
                ['خطاب إنهاء الخدمات', 'pdf', 'secretary', false, -34, [
                    'صورة خطاب إنهاء الخدمات الصادر من جهة العمل دون ذكر سبب الإنهاء.',
                ]],
            ],
            'nasser_criminal' => [
                ['مذكرة الدفاع', 'docx', 'lawyer', false, -200, [
                    'المبالغ محل الدعوى سُلّمت بموجب اتفاق شراكة تجارية، فلا يقوم بها وصف الأمانة الذي تفترضه التهمة.',
                ]],
                ['صك الحكم بعدم الإدانة', 'pdf', 'lawyer', false, -62, [
                    'حكمت الدائرة بعدم إدانة المدّعى عليه ورفض دعوى الحق الخاص.',
                ]],
            ],
            'waha_commercial' => [
                ['صك الحكم', 'pdf', 'manager', false, -204, [
                    'حكمت الدائرة برفض الدعوى لعدم ثبوت الإخلال بعقد التوزيع.',
                ]],
            ],
        ];
    }
}
