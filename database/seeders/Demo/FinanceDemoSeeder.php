<?php

namespace Database\Seeders\Demo;

use App\Domain\Cases\Services\NumberGenerator;
use App\Domain\Finance\Services\FeeContractService;
use App\Enums\ContractStatus;
use App\Enums\InstallmentStatus;
use App\Enums\InvoiceStatus;
use App\Models\ContractInstallment;
use App\Models\FeeContract;
use App\Models\Invoice;
use App\Models\OfficeSetting;
use App\Models\PaymentProof;
use App\Models\Receipt;
use App\Models\User;
use Illuminate\Support\Carbon;
use LogicException;

/**
 * Part 4 — the financial cycle end to end: fee contracts and their installment
 * schedules → tax invoices → payment proofs from the portal → receipts.
 *
 * Every rule the finance services enforce is reproduced here by hand, in date
 * order, and checked:
 *
 *  - schedules come from FeeContractService::buildSchedule() itself, so every
 *    installment is to the halala what the UI would have generated;
 *  - an invoice is issued `sent`, totals = Σ round(qty × price) + 15 % VAT, and
 *    billing an installment flips it to `invoiced` (InvoiceService::issue);
 *  - a receipt re-derives its invoice (`partially_paid` / `paid`); a paid
 *    invoice pays its installment, and the last paid installment completes
 *    the contract (ReceiptService);
 *  - finally the 09:00 sweep: an unpaid `sent` / `partially_paid` invoice past
 *    its due date is `overdue` (invoices:mark-overdue).
 *
 * Numbers follow the generators: FC-NNN in creation order, INV-YYYY-NNNN and
 * REC-YYYY-NNNN contiguous per year — the year of the document's own date — which is what lets the live
 * system continue each sequence without a collision.
 *
 * Coverage: all four fee types; all five contract states (pending approval —
 * one for each portal account, so either can approve live — active, completed,
 * rejected with the client's reason, cancelled); invoices sent, partially paid,
 * paid and overdue (one overdue WITH a partial payment); all four payment
 * methods; receipts in every one of the last twelve months, including this one.
 */
class FinanceDemoSeeder extends DemoSeederPart
{
    private const VAT = FeeContractService::VAT_RATE;

    /** @var array<string, FeeContract> */
    private array $contracts = [];

    /** @var array<string, Invoice> invoice key => invoice */
    private array $invoices = [];

    private DemoFiles $files;

    public function run(): void
    {
        $this->files = new DemoFiles;

        $specs = $this->contractSpecs();
        usort($specs, fn (array $a, array $b) => $a['created'] <=> $b['created']);

        foreach ($specs as $spec) {
            $this->contract($spec);
        }

        $invoiceSpecs = [...$this->installmentInvoiceSpecs($specs), ...$this->standaloneInvoiceSpecs()];
        $this->issueInvoices($invoiceSpecs);
        $this->registerReceipts($invoiceSpecs);
        $this->sweepOverdue();
        $this->proofs($invoiceSpecs);
        $this->assertOutcomes($specs);

        $this->say(sprintf(
            'Finance: %d fee contracts · %d invoices · %d receipts · %d payment proofs',
            count($this->contracts), count($this->invoices), Receipt::count(), PaymentProof::count(),
        ));
    }

    /* ── Contracts ─────────────────────────────────────────────────────── */

    /**
     * One entry per fee contract.
     *
     *   decision     ['status' => active|rejected|cancelled, 'on' => offset, 'by' => staff key|null (portal), 'reason']
     *   installments number => ['condition', 'due', 'invoice' => [...]]
     *   invoice      ['issued', 'due', 'receipts' => [[amount|'rest', Carbon paid, method, staff key, ref, notes]], 'proof' => [...]]
     *   expect       the status the cascade must arrive at — checked at the end
     *
     * @return list<array<string, mixed>>
     */
    private function contractSpecs(): array
    {
        return [
            [
                'key' => 'waha_case', 'client' => 'waha', 'case' => 'waha_commercial',
                'type' => 'fixed', 'amount' => 50000, 'inclusive' => false, 'count' => 2, 'created' => -331,
                'terms' => 'أتعاب مقطوعة قدرها 50,000 ريال غير شاملة ضريبة القيمة المضافة، تُسدَّد على دفعتين: مقدّم عند التوقيع، والباقي عند صدور الحكم الابتدائي. لا تشمل الأتعاب الرسوم ومصاريف الخبرة.',
                'decision' => ['status' => 'active', 'on' => -329, 'by' => 'accountant'],
                'installments' => [
                    1 => ['due' => -327, 'invoice' => ['issued' => -327, 'due' => -313, 'receipts' => [
                        ['rest', $this->day(-318, 11, 0), 'bank_transfer', 'accountant', '7710045231', null],
                    ]]],
                    2 => ['condition' => 'عند صدور الحكم الابتدائي', 'due' => -205, 'invoice' => ['issued' => -204, 'due' => -190, 'receipts' => [
                        ['rest', $this->day(-186, 12, 30), 'check', 'accountant', '004512', 'شيك مصرفي مسحوب على البنك العربي الوطني'],
                    ]]],
                ],
                'expect' => ContractStatus::Completed,
            ],
            [
                'key' => 'ufuq_case', 'client' => 'ufuq', 'case' => 'ufuq_commercial',
                'type' => 'mixed', 'amount' => 95000, 'inclusive' => false, 'count' => 3, 'created' => -301,
                'terms' => 'أتعاب مختلطة: مبلغ مقطوع قدره 80,000 ريال، إضافةً إلى 15,000 ريال عند انتهاء الدعوى صلحاً أو بحكم لصالح الموكّل، غير شاملة ضريبة القيمة المضافة.',
                'decision' => ['status' => 'active', 'on' => -298, 'by' => 'accountant'],
                'installments' => [
                    1 => ['due' => -296, 'invoice' => ['issued' => -296, 'due' => -282, 'receipts' => [
                        ['rest', $this->day(-290, 10, 15), 'bank_transfer', 'accountant', '7710052877', null],
                    ]]],
                    2 => ['condition' => 'بعد تقديم المذكرة الجوابية', 'due' => -200, 'invoice' => ['issued' => -200, 'due' => -186, 'receipts' => [
                        ['rest', $this->day(-185, 13, 0), 'bank_transfer', 'accountant', '7710061409', null],
                    ]]],
                    3 => ['condition' => 'عند انتهاء الدعوى صلحاً أو حكماً', 'due' => -122, 'invoice' => ['issued' => -122, 'due' => -108, 'receipts' => [
                        ['rest', $this->day(-110, 11, 45), 'check', 'manager', '118230', null],
                    ]]],
                ],
                'expect' => ContractStatus::Completed,
            ],
            [
                'key' => 'nasser_case', 'client' => 'nasser', 'case' => 'nasser_criminal',
                'type' => 'fixed', 'amount' => 45000, 'inclusive' => false, 'count' => 1, 'created' => -262,
                'terms' => 'أتعاب مقطوعة قدرها 45,000 ريال غير شاملة ضريبة القيمة المضافة، عن جميع مراحل الدعوى أمام محكمة أول درجة.',
                'decision' => ['status' => 'active', 'on' => -260, 'by' => 'accountant'],
                'installments' => [
                    1 => ['due' => -258, 'invoice' => ['issued' => -258, 'due' => -244, 'receipts' => [
                        [20000, $this->day(-250, 10, 0), 'cash', 'accountant', null, 'دفعة نقدية أولى'],
                        ['rest', $this->day(-230, 12, 0), 'mada', 'accountant', '402155', 'سداد الرصيد المتبقي'],
                    ]]],
                ],
                'expect' => ContractStatus::Completed,
            ],
            [
                'key' => 'omar_case', 'client' => 'omar', 'case' => 'omar_labor',
                'type' => 'percentage', 'amount' => 18000, 'inclusive' => false, 'count' => 1, 'created' => -333,
                'terms' => 'نسبة 10% من إجمالي المبلغ المحكوم به، وقُدّرت بمبلغ 18,000 ريال على أساس مطالبة قدرها 180,000 ريال، تُستحق عند صدور الحكم النهائي.',
                'decision' => ['status' => 'active', 'on' => -331, 'by' => null],
                'installments' => [
                    1 => ['condition' => 'عند صدور الحكم النهائي', 'due' => -22, 'invoice' => [
                        'issued' => -22, 'due' => -8,
                        'proof' => [$this->day(-13, 20, 10), 'إيصال التحويل البنكي.pdf', 'تم التحويل من حسابي الشخصي، أرجو التأكيد.'],
                        'receipts' => [
                            ['rest', $this->day(-12, 10, 30), 'bank_transfer', 'accountant', '9811204563', 'بعد مراجعة إثبات التحويل المرفوع من البوابة'],
                        ],
                    ]],
                ],
                'expect' => ContractStatus::Completed,
            ],
            [
                'key' => 'bayan_case', 'client' => 'bayan', 'case' => 'bayan_commercial',
                'type' => 'fixed', 'amount' => 120000, 'inclusive' => false, 'count' => 3, 'created' => -156,
                'terms' => 'أتعاب مقطوعة قدرها 120,000 ريال غير شاملة ضريبة القيمة المضافة، تُسدَّد على ثلاث دفعات متساوية وفق الجدول. لا تشمل الأتعاب الرسوم القضائية ومصاريف الخبرة الحسابية.',
                'decision' => ['status' => 'active', 'on' => -154, 'by' => null],
                'installments' => [
                    1 => ['due' => -153, 'invoice' => [
                        'issued' => -153, 'due' => -139,
                        'proof' => [$this->day(-151, 15, 20), 'إشعار تحويل الدفعة الأولى.pdf', 'تم تحويل الدفعة الأولى من حساب المؤسسة.'],
                        'receipts' => [
                            ['rest', $this->day(-150, 10, 0), 'bank_transfer', 'accountant', '9811177240', null],
                        ],
                    ]],
                    2 => ['condition' => 'بعد جلسة المرافعة الأولى', 'due' => -28, 'invoice' => [
                        'issued' => -28, 'due' => 2,
                        // Pending review: the proof of the balance arrived after the
                        // partial payment and nobody has registered it yet.
                        'proof' => [now()->subHours(3), 'إشعار تحويل المبلغ المتبقي.pdf', 'تم تحويل المبلغ المتبقي من الدفعة الثانية (26,000 ريال).'],
                        'receipts' => [
                            [20000, $this->thisMonth(2, 11, 0), 'mada', 'accountant', '402871', 'دفعة جزئية من الدفعة الثانية'],
                        ],
                    ]],
                    3 => ['condition' => 'عند صدور الحكم الابتدائي', 'due' => 90],
                ],
                'expect' => ContractStatus::Active,
            ],
            [
                'key' => 'rawasi_realestate', 'client' => 'rawasi', 'case' => 'rawasi_realestate',
                'type' => 'fixed', 'amount' => 85000, 'inclusive' => true, 'count' => 2, 'created' => -153,
                'terms' => 'أتعاب مقطوعة قدرها 85,000 ريال شاملة ضريبة القيمة المضافة، تُسدَّد على دفعتين.',
                'decision' => ['status' => 'active', 'on' => -152, 'by' => 'accountant'],
                'installments' => [
                    1 => ['due' => -151, 'invoice' => ['issued' => -151, 'due' => -137, 'receipts' => [
                        ['rest', $this->day(-140, 10, 30), 'bank_transfer', 'accountant', '7710098311', null],
                    ]]],
                    // Unpaid and past due — the overdue tile has something real behind it.
                    2 => ['condition' => 'عند صدور الحكم أو الصلح', 'due' => -40, 'invoice' => ['issued' => -40, 'due' => -26, 'receipts' => []]],
                ],
                'expect' => ContractStatus::Active,
            ],
            [
                'key' => 'rawasi_admin', 'client' => 'rawasi', 'case' => 'rawasi_admin',
                'type' => 'hourly', 'amount' => 40000, 'inclusive' => false, 'count' => 2, 'created' => -97,
                'terms' => 'أتعاب بالساعة بسعر 1,000 ريال للساعة، بحدّ تقديري قدره 40 ساعة عمل، تُسوّى الساعات الفعلية مع الدفعة الأخيرة.',
                'decision' => ['status' => 'active', 'on' => -96, 'by' => 'accountant'],
                'installments' => [
                    1 => ['due' => -60, 'invoice' => ['issued' => -60, 'due' => -46, 'receipts' => [
                        ['rest', $this->day(-44, 9, 40), 'bank_transfer', 'accountant', '7710120456', null],
                    ]]],
                    2 => ['due' => -6, 'invoice' => ['issued' => -6, 'due' => 8, 'receipts' => []]],
                ],
                'expect' => ContractStatus::Active,
            ],
            [
                'key' => 'khalid_case', 'client' => 'khalid', 'case' => 'khalid_inheritance',
                'type' => 'fixed', 'amount' => 30000, 'inclusive' => false, 'count' => 2, 'created' => -123,
                'terms' => 'أتعاب مقطوعة قدرها 30,000 ريال غير شاملة ضريبة القيمة المضافة، عن دعوى القسمة حتى صدور الحكم.',
                'decision' => ['status' => 'active', 'on' => -122, 'by' => 'accountant'],
                'installments' => [
                    1 => ['due' => -121, 'invoice' => ['issued' => -121, 'due' => -107, 'receipts' => [
                        ['rest', $this->day(-100, 12, 15), 'cash', 'accountant', null, null],
                    ]]],
                    2 => ['condition' => 'عند صدور حكم القسمة', 'due' => 45],
                ],
                'expect' => ContractStatus::Active,
            ],
            [
                'key' => 'sanabel_case', 'client' => 'sanabel', 'case' => 'sanabel_labor',
                'type' => 'fixed', 'amount' => 60000, 'inclusive' => false, 'count' => 2, 'created' => -72,
                'terms' => 'أتعاب مقطوعة قدرها 60,000 ريال غير شاملة ضريبة القيمة المضافة، للدفاع في الدعوى العمالية أمام محكمة أول درجة.',
                'decision' => ['status' => 'active', 'on' => -71, 'by' => 'accountant'],
                'installments' => [
                    1 => ['due' => -65, 'invoice' => ['issued' => -65, 'due' => -51, 'receipts' => [
                        ['rest', $this->day(-58, 11, 20), 'check', 'accountant', '220917', null],
                    ]]],
                    // Partly paid, then past due — overdue WITH a balance, the case
                    // a client most often phones about.
                    2 => ['condition' => 'بعد الجلسة الثانية', 'due' => -35, 'invoice' => ['issued' => -35, 'due' => -21, 'receipts' => [
                        [30000, $this->day(-15, 10, 10), 'bank_transfer', 'accountant', '7710143382', 'سداد جزئي — وعد العميل بسداد الباقي'],
                    ]]],
                ],
                'expect' => ContractStatus::Active,
            ],
            [
                'key' => 'ufuq_execution', 'client' => 'ufuq', 'case' => 'ufuq_execution',
                'type' => 'percentage', 'amount' => 22500, 'inclusive' => false, 'count' => 1, 'created' => -46,
                'terms' => 'نسبة 5% من المبلغ المنفّذ (450,000 ريال)، تُستحق عند تحصيله فعلياً.',
                'decision' => ['status' => 'active', 'on' => -44, 'by' => 'accountant'],
                'installments' => [
                    1 => ['condition' => 'عند تحصيل المبلغ المنفّذ', 'due' => 60],
                ],
                'expect' => ContractStatus::Active,
            ],
            [
                'key' => 'sara_case', 'client' => 'sara', 'case' => 'sara_labor',
                'type' => 'fixed', 'amount' => 25000, 'inclusive' => false, 'count' => 2, 'created' => -36,
                'terms' => 'أتعاب مقطوعة قدرها 25,000 ريال غير شاملة ضريبة القيمة المضافة، تُسدَّد على دفعتين.',
                'decision' => ['status' => 'active', 'on' => -35, 'by' => 'accountant'],
                'installments' => [
                    1 => ['due' => -34, 'invoice' => ['issued' => -34, 'due' => -20, 'receipts' => [
                        ['rest', $this->day(-17, 13, 10), 'mada', 'accountant', '403318', null],
                    ]]],
                    2 => ['condition' => 'عند صدور الحكم الابتدائي', 'due' => 75],
                ],
                'expect' => ContractStatus::Active,
            ],
            [
                'key' => 'omar_execution_v1', 'client' => 'omar', 'case' => null,
                'type' => 'fixed', 'amount' => 12000, 'inclusive' => false, 'count' => 1, 'created' => -20,
                'terms' => 'أتعاب متابعة تنفيذ الحكم العمالي الصادر لصالح الموكّل حتى تحصيل المبلغ المحكوم به، دفعة واحدة مقدّماً.',
                'decision' => ['status' => 'rejected', 'on' => -18, 'by' => null,
                    'reason' => 'نرغب في تقسيط الأتعاب على دفعتين بدلاً من دفعة واحدة مقدّماً.'],
                'installments' => [],
                'expect' => ContractStatus::Rejected,
            ],
            [
                // The renegotiated version — waiting on the client, who can approve it live.
                'key' => 'omar_execution_v2', 'client' => 'omar', 'case' => null,
                'type' => 'fixed', 'amount' => 12000, 'inclusive' => false, 'count' => 2, 'created' => -16,
                'terms' => 'أتعاب متابعة تنفيذ الحكم العمالي الصادر لصالح الموكّل حتى تحصيل المبلغ المحكوم به، على دفعتين بناءً على طلب الموكّل.',
                'installments' => [
                    1 => ['due' => 5],
                    2 => ['condition' => 'عند تحصيل المبلغ المحكوم به', 'due' => 60],
                ],
                'expect' => ContractStatus::PendingApproval,
            ],
            [
                'key' => 'bayan_retainer', 'client' => 'bayan', 'case' => null,
                'type' => 'mixed', 'amount' => 96000, 'inclusive' => false, 'count' => 4, 'created' => -5,
                'terms' => 'اتفاقية خدمات استشارية سنوية للإدارة القانونية: مراجعة العقود وإبداء الآراء القانونية وصياغة الخطابات، بأتعاب سنوية قدرها 96,000 ريال تُسدَّد ربع سنوياً، وما زاد على عشرين طلباً في الربع يُحتسب بالساعة.',
                'installments' => [
                    1 => ['condition' => 'الربع الأول', 'due' => 10],
                    2 => ['condition' => 'الربع الثاني', 'due' => 100],
                    3 => ['condition' => 'الربع الثالث', 'due' => 190],
                    4 => ['condition' => 'الربع الرابع', 'due' => 280],
                ],
                'expect' => ContractStatus::PendingApproval,
            ],
            [
                'key' => 'amal', 'client' => 'amal', 'case' => null,
                'type' => 'fixed', 'amount' => 20000, 'inclusive' => false, 'count' => 1, 'created' => -48,
                'terms' => 'أتعاب مقطوعة لرفع دعوى نفقة، مشروطة باستكمال الوكالة الشرعية.',
                'decision' => ['status' => 'cancelled', 'on' => -40, 'by' => 'manager'],
                'installments' => [],
                'expect' => ContractStatus::Cancelled,
            ],
        ];
    }

    /** @param  array<string, mixed>  $spec */
    private function contract(array $spec): void
    {
        $created = $this->day($spec['created'], 10, 0);

        /** @var FeeContract $contract */
        $contract = $this->asCauser($this->staff('accountant'), fn () => FeeContract::create([
            'contract_number'    => NumberGenerator::nextContract(),
            'client_id'          => $this->client($spec['client'])->id,
            'case_id'            => $spec['case'] ? $this->legalCase($spec['case'])->id : null,
            'type'               => $spec['type'],
            'amount'             => $spec['amount'],
            'tax_inclusive'      => $spec['inclusive'],
            'installments_count' => $spec['count'],
            'status'             => ContractStatus::PendingApproval->value,
            'terms'              => $spec['terms'],
            'created_at'         => $created,
            'updated_at'         => $created,
        ]), $created);

        // The schedule the UI would have generated — from the service's own
        // calculator, so the halalas reconcile exactly.
        $rows = app(FeeContractService::class)->buildSchedule(
            (float) $spec['amount'], (bool) $spec['inclusive'], (int) $spec['count'],
        );

        foreach ($rows as $row) {
            $plan = $spec['installments'][$row['installment_number']] ?? [];

            ContractInstallment::create([
                ...$row,
                'contract_id'   => $contract->id,
                'due_condition' => $plan['condition'] ?? $row['due_condition'],
                'due_date'      => isset($plan['due']) ? today()->addDays($plan['due'])->toDateString() : null,
                'created_at'    => $created,
                'updated_at'    => $created,
            ]);
        }

        if (isset($spec['decision'])) {
            $decision = $spec['decision'];
            $on = $this->day($decision['on'], 14, 0);
            $by = $decision['by'] ? $this->staff($decision['by']) : null;   // null = the client, from the portal

            $this->asCauser($by, fn () => $contract->update(match ($decision['status']) {
                'active'    => ['status' => ContractStatus::Active->value, 'client_approved_at' => $on, 'updated_at' => $on],
                'rejected'  => ['status' => ContractStatus::Rejected->value, 'rejection_reason' => $decision['reason'], 'updated_at' => $on],
                'cancelled' => ['status' => ContractStatus::Cancelled->value, 'updated_at' => $on],
            }), $on);
        }

        $this->contracts[$spec['key']] = $contract;
    }

    /* ── Invoices ──────────────────────────────────────────────────────── */

    /**
     * @param  list<array<string, mixed>>  $contractSpecs
     * @return list<array<string, mixed>>
     */
    private function installmentInvoiceSpecs(array $contractSpecs): array
    {
        $specs = [];

        foreach ($contractSpecs as $spec) {
            foreach ($spec['installments'] as $number => $plan) {
                if (! isset($plan['invoice'])) {
                    continue;
                }

                $contract    = $this->contracts[$spec['key']];
                $installment = $contract->installments()->where('installment_number', $number)->firstOrFail();

                $specs[] = $plan['invoice'] + [
                    'key'         => "{$spec['key']}#{$number}",
                    'client'      => $spec['client'],
                    'contract'    => $contract,
                    'installment' => $installment,
                    // InvoiceCreate's own pre-fill for an installment line.
                    'items'       => [["أتعاب محاماة — {$installment->due_condition}", 1, (float) $installment->amount_before_tax]],
                    'notes'       => "فاتورة الدفعة رقم {$number} من عقد الأتعاب {$contract->contract_number}.",
                ];
            }
        }

        return $specs;
    }

    /**
     * Invoices with no contract behind them — consultations and recharged
     * expenses, which is most of a firm's small billing.
     *
     * @return list<array<string, mixed>>
     */
    private function standaloneInvoiceSpecs(): array
    {
        return [
            ['key' => 'omar_consult', 'client' => 'omar', 'issued' => -338, 'due' => -324,
                'items' => [['استشارة عمالية أولية ودراسة المستندات', 1, 800]],
                'receipts' => [['rest', $this->day(-338, 13, 0), 'cash', 'accountant', null, null]]],
            ['key' => 'waha_consult', 'client' => 'waha', 'issued' => -250, 'due' => -236,
                'items' => [['استشارة قانونية في مسودة عقد توزيع جديد', 1, 2500]],
                'receipts' => [['rest', $this->day(-245, 10, 0), 'bank_transfer', 'accountant', '7710081120', null]]],
            ['key' => 'khalid_consult', 'client' => 'khalid', 'issued' => -125, 'due' => -111,
                'items' => [['استشارة قانونية أولية في قسمة التركة', 1, 1500]],
                'receipts' => [['rest', $this->day(-125, 12, 0), 'cash', 'accountant', null, null]]],
            ['key' => 'sanabel_policy', 'client' => 'sanabel', 'issued' => -100, 'due' => -86,
                'items' => [['مراجعة لائحة تنظيم العمل الداخلية', 1, 7500]],
                'receipts' => [['rest', $this->day(-95, 11, 0), 'bank_transfer', 'accountant', '7710109964', null]]],
            ['key' => 'rawasi_expenses', 'client' => 'rawasi', 'issued' => -90, 'due' => -76,
                'items' => [['مصاريف خبير هندسي', 1, 6000], ['ترجمة مستندات معتمدة', 4, 200]],
                'receipts' => [['rest', $this->day(-80, 9, 30), 'check', 'manager', '330412', null]]],
            ['key' => 'bayan_extra', 'client' => 'bayan', 'issued' => -75, 'due' => -61,
                'items' => [['أتعاب حضور جلسة إضافية', 1, 3500], ['مصاريف انتقال وإقامة', 1, 1200]],
                'receipts' => [['rest', $this->day(-70, 10, 45), 'bank_transfer', 'accountant', '9811190077', null]]],
            ['key' => 'sara_consult', 'client' => 'sara', 'issued' => -37, 'due' => -23,
                'items' => [['استشارة عمالية وصياغة إنذار لجهة العمل', 1, 2000]],
                'receipts' => [['rest', $this->day(-37, 16, 0), 'mada', 'accountant', '401127', null]]],
            ['key' => 'khalid_urgent', 'client' => 'khalid', 'issued' => $this->offsetOf($this->thisMonth(1)), 'due' => 13,
                'items' => [['استشارة عاجلة بشأن عقد إيجار', 1, 1000]],
                'receipts' => [['rest', $this->thisMonth(1, 15, 30), 'mada', 'accountant', '404002', null]]],
        ];
    }

    /** @param  list<array<string, mixed>>  $specs */
    private function issueInvoices(array $specs): void
    {
        usort($specs, fn (array $a, array $b) => [$a['issued'], $a['key']] <=> [$b['issued'], $b['key']]);
        $sequence = [];

        foreach ($specs as $spec) {
            $issued = $this->day($spec['issued'], 9, 30);
            $year   = $issued->format('Y');
            $sequence[$year] = ($sequence[$year] ?? 0) + 1;

            // InvoiceService::issue — line totals rounded, then VAT on the sum.
            $subtotal = round(array_sum(array_map(fn (array $i) => round($i[1] * $i[2], 2), $spec['items'])), 2);
            $tax      = round($subtotal * self::VAT, 2);

            $invoice = Invoice::create([
                'invoice_number' => sprintf('INV-%s-%04d', $year, $sequence[$year]),
                'client_id'      => $this->client($spec['client'])->id,
                'contract_id'    => isset($spec['contract']) ? $spec['contract']->id : null,
                'installment_id' => isset($spec['installment']) ? $spec['installment']->id : null,
                'issued_at'      => $issued->toDateString(),
                'due_at'         => today()->addDays($spec['due'])->toDateString(),
                'subtotal'       => $subtotal,
                'tax_amount'     => $tax,
                'total'          => round($subtotal + $tax, 2),
                'status'         => InvoiceStatus::Sent->value,
                'notes'          => $spec['notes'] ?? null,
                'created_at'     => $this->notAfterNow($issued),
                'updated_at'     => $this->notAfterNow($issued),
            ]);

            foreach ($spec['items'] as $i => [$description, $quantity, $price]) {
                $invoice->items()->create([
                    'description' => $description,
                    'quantity'    => $quantity,
                    'unit_price'  => $price,
                    'total'       => round($quantity * $price, 2),
                    'sort_order'  => $i + 1,
                    'created_at'  => $issued,
                    'updated_at'  => $issued,
                ]);
            }

            if (isset($spec['installment'])) {
                $spec['installment']->update(['status' => InstallmentStatus::Invoiced->value, 'updated_at' => $issued]);
            }

            $this->invoices[$spec['key']] = $invoice;
        }
    }

    /* ── Receipts ──────────────────────────────────────────────────────── */

    /** @param  list<array<string, mixed>>  $invoiceSpecs */
    private function registerReceipts(array $invoiceSpecs): void
    {
        $receipts = [];
        foreach ($invoiceSpecs as $spec) {
            foreach ($spec['receipts'] ?? [] as $receipt) {
                $receipts[] = [$spec['key'], ...$receipt];
            }
        }

        // Date order across ALL invoices: REC numbers rise with the date, and a
        // contract completes on the day its LAST installment is paid.
        usort($receipts, fn (array $a, array $b) => $a[2] <=> $b[2]);
        $sequence = [];

        foreach ($receipts as [$invoiceKey, $amount, $paidAt, $method, $by, $reference, $notes]) {
            /** @var Carbon $paidAt */
            $invoice = $this->invoices[$invoiceKey]->refresh();
            $paidSoFar = round((float) $invoice->receipts()->sum('amount_collected'), 2);
            $remaining = round((float) $invoice->total - $paidSoFar, 2);
            $amount    = $amount === 'rest' ? $remaining : (float) $amount;

            if ($amount <= 0 || $amount > $remaining) {
                throw new LogicException("Receipt of {$amount} on {$invoice->invoice_number} exceeds its balance of {$remaining}.");
            }

            $year = $paidAt->format('Y');
            $sequence[$year] = ($sequence[$year] ?? 0) + 1;
            $recorder = $this->staff($by);

            Receipt::create([
                'receipt_number'   => sprintf('REC-%s-%04d', $year, $sequence[$year]),
                'invoice_id'       => $invoice->id,
                'client_id'        => $invoice->client_id,
                'created_by'       => $recorder->id,
                'amount_collected' => $amount,
                'payment_method'   => $method,
                'paid_at'          => $paidAt->toDateString(),
                'reference_number' => $reference,
                'notes'            => $notes,
                'created_at'       => $this->notAfterNow($paidAt),
                'updated_at'       => $this->notAfterNow($paidAt),
            ]);

            $this->cascade($invoice, round($paidSoFar + $amount, 2), $paidAt, $recorder);
        }
    }

    /** ReceiptService::recalculateInvoiceStatus + cascadeToInstallmentAndContract. */
    private function cascade(Invoice $invoice, float $paid, Carbon $at, User $recorder): void
    {
        $fullyPaid = $paid >= round((float) $invoice->total, 2);

        $invoice->update([
            'status'     => ($fullyPaid ? InvoiceStatus::Paid : InvoiceStatus::PartiallyPaid)->value,
            'updated_at' => $at,
        ]);

        if (! $fullyPaid || $invoice->installment_id === null) {
            return;
        }

        $installment = ContractInstallment::findOrFail($invoice->installment_id);
        $installment->update(['status' => InstallmentStatus::Paid->value, 'updated_at' => $at]);

        $contract = $installment->contract()->first();
        $unpaid = $contract->installments()->where('status', '!=', InstallmentStatus::Paid->value)->exists();

        if ($contract->status === ContractStatus::Active && ! $unpaid) {
            $this->asCauser($recorder, fn () => $contract->update([
                'status'     => ContractStatus::Completed->value,
                'updated_at' => $at,
            ]), $at);
        }
    }

    /**
     * invoices:mark-overdue at 09:00 on the day after the due date. A single
     * query-builder UPDATE in production too — no model events, no audit row.
     */
    private function sweepOverdue(): void
    {
        foreach ($this->invoices as $invoice) {
            $invoice->refresh();

            if ($invoice->due_at->lt(today())
                && in_array($invoice->status, [InvoiceStatus::Sent, InvoiceStatus::PartiallyPaid], true)) {
                Invoice::whereKey($invoice->id)->toBase()->update([
                    'status'     => InvoiceStatus::Overdue->value,
                    'updated_at' => $invoice->due_at->copy()->addDay()->setTime(9, 0),
                ]);
            }
        }
    }

    /* ── Payment proofs ────────────────────────────────────────────────── */

    /**
     * What a client uploads from the portal (PortalInvoiceController::storeProof).
     *
     * @param  list<array<string, mixed>>  $invoiceSpecs
     */
    private function proofs(array $invoiceSpecs): void
    {
        foreach ($invoiceSpecs as $spec) {
            if (! isset($spec['proof'])) {
                continue;
            }

            [$at, $originalName, $note] = $spec['proof'];
            $invoice = $this->invoices[$spec['key']];
            $client  = $this->client($spec['client']);

            $file = $this->files->pdf("payment-proofs/{$invoice->id}", 'إشعار تحويل بنكي', [
                'المحوِّل'       => $client->company_name ?: $client->name,
                'المستفيد'       => (string) OfficeSetting::current()?->office_name,
                'رقم الفاتورة'   => $invoice->invoice_number,
                'تاريخ التحويل'  => $at->format('Y/m/d'),
            ], [$note]);

            PaymentProof::create([
                'invoice_id'    => $invoice->id,
                'client_id'     => $client->id,
                'file_path'     => $file['path'],
                'original_name' => $originalName,
                'file_type'     => $file['type'],
                'file_size'     => $file['size'],
                'note'          => $note,
                'created_at'    => $at,
                'updated_at'    => $at,
            ]);
        }
    }

    /* ── Self-check ────────────────────────────────────────────────────── */

    /** @param  list<array<string, mixed>>  $specs */
    private function assertOutcomes(array $specs): void
    {
        foreach ($specs as $spec) {
            $actual = $this->contracts[$spec['key']]->refresh()->status;

            if ($actual !== $spec['expect']) {
                throw new LogicException(sprintf(
                    'Contract %s ended %s, the dataset expects %s.',
                    $spec['key'], $actual->value, $spec['expect']->value,
                ));
            }
        }
    }

    private function offsetOf(Carbon $date): int
    {
        return (int) today()->diffInDays($date->copy()->startOfDay(), false);
    }
}
