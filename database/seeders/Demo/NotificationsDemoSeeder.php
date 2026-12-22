<?php

namespace Database\Seeders\Demo;

use App\Enums\ContractStatus;
use App\Models\AdvisoryContract;
use App\Models\Client;
use App\Models\FeeContract;
use App\Models\Hearing;
use App\Models\Invoice;
use App\Models\LegalCase;
use App\Models\LegalRequest;
use App\Models\Obligation;
use App\Models\RequestComment;
use App\Models\Task;
use App\Models\User;
use App\Notifications\CaseAssignedNotification;
use App\Notifications\ContractApprovalNotification;
use App\Notifications\ContractApprovedNotification;
use App\Notifications\ContractExpiryNotification;
use App\Notifications\ContractRejectedNotification;
use App\Notifications\HearingReminderNotification;
use App\Notifications\InvoiceIssuedNotification;
use App\Notifications\LegalRequestAssignedNotification;
use App\Notifications\LegalRequestClientApprovalNotification;
use App\Notifications\LegalRequestCommentNotification;
use App\Notifications\LegalRequestCompletedNotification;
use App\Notifications\LegalRequestConvertedNotification;
use App\Notifications\LegalRequestReturnedNotification;
use App\Notifications\LegalRequestReviewRequestedNotification;
use App\Notifications\LegalRequestSubmittedNotification;
use App\Notifications\ObligationReminderNotification;
use App\Notifications\PaymentConfirmedNotification;
use App\Notifications\PaymentProofUploadedNotification;
use App\Notifications\PaymentReceivedNotification;
use App\Notifications\TaskDueReminderNotification;
use App\Notifications\UnassignedRequestEscalatedNotification;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Notifications\Notification;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Part 6 — what is waiting in each bell when the presenter signs in.
 *
 * Every entry is produced by the system's OWN notification class: the row's
 * `data` is that class's toDatabase() for that recipient, so title, body and
 * link are exactly what production would have stored. Only the moment is
 * chosen here — the event's own date — which the queue (the normal route)
 * cannot do: a queued notification is stamped when the worker runs.
 *
 * Recipients follow the listeners: the assignee, the holders of the approving
 * or assigning permission, the finance staff, the company. Two classes are
 * deliberately NOT used for clients — CaseClosedNotification and
 * HearingReminderNotification link to staff routes, and a portal user who
 * clicks them lands on a login page.
 *
 * A read entry is never older than 90 days: notifications:prune deletes those.
 */
class NotificationsDemoSeeder extends DemoSeederPart
{
    private int $count = 0;

    public function run(): void
    {
        $lawyer     = $this->staff('lawyer');
        $manager    = $this->staff('manager');
        $secretary  = $this->staff('secretary');
        $accountant = $this->staff('accountant');
        $admin      = $this->staff('admin');
        $bayan      = $this->client('bayan');
        $omar       = $this->client('omar');

        $rebar       = $this->request('مراجعة عقد توريد حديد التسليح لمشروع برج الأعمال');
        $arbitration = $this->request('رأي قانوني في صياغة شرط التحكيم بعقود المقاولات من الباطن');
        $hrPolicy    = $this->request('مذكرة رأي في تعديل لائحة تنظيم العمل');
        $lateNotice  = $this->request('إعداد إنذار رسمي لمقاول باطن متأخر عن التسليم');
        $zakat       = $this->request('استشارة حول المعاملة الزكوية للدفعات المقدّمة في عقود المقاولات');
        $concrete    = $this->request('دراسة إخلال المورّد بعقد توريد الخرسانة الجاهزة والمطالبة بالتعويض');
        $template    = $this->request('مراجعة نموذج عقد العمل الموحّد للكوادر الطبية');
        $radiology   = $this->request('دراسة مخالفة الجهة الصحية بشأن ترخيص قسم الأشعة');
        $remoteWork  = $this->request('استشارة بشأن سياسة العمل عن بُعد للموظفين الإداريين');
        $omarConsult = $this->request('استشارة بشأن إجراءات تنفيذ حكم مستحقات نهاية الخدمة');
        $termination = $this->request('صياغة خطاب فسخ عقد مقاول باطن');

        $bayanCase      = $this->contractFor($bayan, ContractStatus::Active);
        $bayanRetainer  = $this->contractFor($bayan, ContractStatus::PendingApproval);
        $omarRejected   = $this->contractFor($omar, ContractStatus::Rejected);
        $omarPending    = $this->contractFor($omar, ContractStatus::PendingApproval);
        $saraContract   = FeeContract::where('case_id', $this->legalCase('sara_labor')->id)->first();

        $bayanSecond    = $bayanCase ? Invoice::where('contract_id', $bayanCase->id)->orderByDesc('issued_at')->first() : null;
        $bayanPartial   = $bayanSecond?->receipts()->first();
        $omarInvoice    = Invoice::whereHas('contract', fn ($q) => $q->where('case_id', $this->legalCase('omar_labor')->id))->first();
        $omarReceipt    = $omarInvoice?->receipts()->first();

        $maintenance = AdvisoryContract::where('title', 'عقد صيانة المعدات الثقيلة')->first();
        $rawasiCr    = Obligation::where('title', 'تجديد السجل التجاري')->where('client_id', $this->client('rawasi')->id)->first();

        $minutesTask  = Task::where('title', 'تسجيل محضر جلسة المرافعة الأخيرة')->first();
        $deedsTask    = Task::where('title', 'تجهيز صور صكوك العقارات للجلسة')->first();
        $najizTask    = Task::where('title', 'تحديث بيانات المكتب في منصة ناجز')->first();
        $adminHearing = Hearing::where('case_id', $this->legalCase('rawasi_admin')->id)->orderByDesc('scheduled_at')->first();

        $clientComment = fn (?LegalRequest $r) => $r ? RequestComment::where('legal_request_id', $r->id)
            ->where('author_type', Client::class)->where('is_system', false)->oldest()->first() : null;
        $staffReply = fn (?LegalRequest $r) => $r ? RequestComment::where('legal_request_id', $r->id)
            ->where('author_type', User::class)->where('is_system', false)->where('is_internal', false)->latest()->first() : null;

        // ── The adviser ───────────────────────────────────────────────────
        $this->send($lawyer, $rebar ? new LegalRequestAssignedNotification($rebar) : null, $this->day(-6, 10, 15));
        $this->send($lawyer, ($c = $clientComment($rebar)) ? new LegalRequestCommentNotification($c) : null, Carbon::parse($c?->created_at));
        $this->send($lawyer, $radiology ? new LegalRequestReturnedNotification($radiology, $radiology->rejection_reason, false) : null, $this->day(-7, 10, 0));
        $this->send($lawyer, $minutesTask ? new TaskDueReminderNotification($minutesTask) : null, $this->notAfterNow($this->day(0, 7, 30)));
        $this->send($lawyer, $hrPolicy ? new LegalRequestAssignedNotification($hrPolicy) : null, $this->day(-20, 10, 0), read: true);
        $this->send($lawyer, $adminHearing ? new HearingReminderNotification($adminHearing) : null, $this->day(-4, 8, 0), read: true);
        $this->send($lawyer, $termination ? new LegalRequestCompletedNotification($termination, byClient: true) : null, $this->day(-22, 18, 31), read: true);
        $this->send($lawyer, ($case = LegalCase::where('najiz_case_number', DemoDirectory::caseNajiz('bayan_supply'))->first()) ? new CaseAssignedNotification($case) : null, $this->day(-30, 10, 5), read: true);
        $this->send($lawyer, new CaseAssignedNotification($this->legalCase('sara_labor')), $this->day(-35, 11, 5), read: true);

        // ── Approver / assigner (and finance staff) ───────────────────────
        $this->send($manager, $arbitration ? new LegalRequestReviewRequestedNotification($arbitration) : null, $this->day(-2, 17, 0));
        $this->send($manager, $template ? new LegalRequestReviewRequestedNotification($template) : null, $this->day(-3, 15, 0));
        $this->send($manager, $lateNotice ? new UnassignedRequestEscalatedNotification($lateNotice) : null, $this->day(-2, 8, 30));
        $this->send($manager, $remoteWork ? new LegalRequestSubmittedNotification($remoteWork) : null, $this->day(-1, 13, 0));
        $this->send($manager, $bayanSecond ? new PaymentProofUploadedNotification($bayanSecond) : null, now()->subHours(3));
        $this->send($manager, $maintenance ? new ContractExpiryNotification($maintenance, ContractExpiryNotification::EXPIRY) : null, $this->day(-12, 7, 15));
        $this->send($manager, $lateNotice ? new LegalRequestSubmittedNotification($lateNotice) : null, $this->day(-4, 8, 20), read: true);
        $this->send($manager, $maintenance ? new ContractExpiryNotification($maintenance, ContractExpiryNotification::RENEWAL) : null, $this->day(-26, 7, 15), read: true);
        $this->send($manager, $rawasiCr ? new ObligationReminderNotification($rawasiCr) : null, $this->day(-20, 7, 0), read: true);
        $this->send($manager, $omarRejected ? new ContractRejectedNotification($omarRejected) : null, $this->day(-18, 14, 0), read: true);
        $this->send($manager, $bayanPartial && $bayanSecond ? new PaymentConfirmedNotification($bayanPartial, $bayanSecond) : null, Carbon::parse($bayanPartial?->created_at), read: true);

        // The renewal/expiry reminders go to the company's whole legal team.
        $this->send($lawyer, $maintenance ? new ContractExpiryNotification($maintenance, ContractExpiryNotification::EXPIRY) : null, $this->day(-12, 7, 15), read: true);

        // ── Super role: included with the assigners ───────────────────────
        $this->send($admin, $remoteWork ? new LegalRequestSubmittedNotification($remoteWork) : null, $this->day(-1, 13, 0));
        $this->send($admin, $lateNotice ? new UnassignedRequestEscalatedNotification($lateNotice) : null, $this->day(-2, 8, 30));

        // ── Finance ───────────────────────────────────────────────────────
        $this->send($accountant, $bayanSecond ? new PaymentProofUploadedNotification($bayanSecond) : null, now()->subHours(3));
        $this->send($accountant, $omarRejected ? new ContractRejectedNotification($omarRejected) : null, $this->day(-18, 14, 0));
        $this->send($accountant, $bayanPartial && $bayanSecond ? new PaymentConfirmedNotification($bayanPartial, $bayanSecond) : null, Carbon::parse($bayanPartial?->created_at), read: true);
        $this->send($accountant, $omarInvoice ? new PaymentProofUploadedNotification($omarInvoice) : null, $this->day(-13, 20, 10), read: true);
        $this->send($accountant, $saraContract ? new ContractApprovedNotification($saraContract) : null, $this->day(-35, 14, 0), read: true);

        // ── Office staff: due-date reminders ──────────────────────────────
        $this->send($secretary, $najizTask ? new TaskDueReminderNotification($najizTask) : null, $this->day(-5, 7, 30));
        $this->send($secretary, $deedsTask ? new TaskDueReminderNotification($deedsTask) : null, $this->day(-4, 7, 30), read: true);

        // ── The company's portal ──────────────────────────────────────────
        $this->send($bayan, $bayanRetainer ? new ContractApprovalNotification($bayanRetainer) : null, $this->day(-5, 10, 5));
        $this->send($bayan, $hrPolicy ? new LegalRequestClientApprovalNotification($hrPolicy) : null, $this->day(-4, 11, 30));
        $this->send($bayan, ($r = $staffReply($hrPolicy)) ? new LegalRequestCommentNotification($r) : null, Carbon::parse($r?->created_at));
        $this->send($bayan, $bayanPartial && $bayanSecond ? new PaymentReceivedNotification($bayanPartial, $bayanSecond) : null, Carbon::parse($bayanPartial?->created_at));
        $this->send($bayan, $bayanSecond ? new InvoiceIssuedNotification($bayanSecond) : null, $this->day(-28, 9, 35), read: true);
        $this->send($bayan, ($r = $staffReply($rebar)) ? new LegalRequestCommentNotification($r) : null, Carbon::parse($r?->created_at), read: true);
        $this->send($bayan, $concrete ? new LegalRequestConvertedNotification($concrete) : null, $this->day(-30, 10, 0), read: true);
        $this->send($bayan, $zakat ? new LegalRequestCompletedNotification($zakat) : null, $this->day(-62, 13, 0), read: true);

        // ── The individual's portal ───────────────────────────────────────
        $this->send($omar, $omarPending ? new ContractApprovalNotification($omarPending) : null, $this->day(-16, 10, 5));
        $this->send($omar, ($r = $staffReply($omarConsult)) ? new LegalRequestCommentNotification($r) : null, Carbon::parse($r?->created_at));
        $this->send($omar, $omarRejected ? new ContractApprovalNotification($omarRejected) : null, $this->day(-20, 10, 5), read: true);
        $this->send($omar, $omarInvoice ? new InvoiceIssuedNotification($omarInvoice) : null, $this->day(-22, 9, 35), read: true);
        $this->send($omar, $omarReceipt && $omarInvoice ? new PaymentReceivedNotification($omarReceipt, $omarInvoice) : null, Carbon::parse($omarReceipt?->created_at), read: true);

        $this->say("Notifications: {$this->count} bell entries (unread and read) across staff and portal accounts");
    }

    /**
     * One row in `notifications`, exactly as the database channel writes it —
     * FQCN in `type`, the class's toDatabase() as `data` — at the event's moment.
     * A null notification (its record is missing) is skipped, never faked.
     */
    private function send(Model $to, ?Notification $notification, Carbon $at, bool $read = false): void
    {
        if ($notification === null) {
            return;
        }

        $at = $this->notAfterNow($at);

        DB::table('notifications')->insert([
            'id'              => (string) Str::uuid(),
            'type'            => $notification::class,
            'notifiable_type' => $to->getMorphClass(),
            'notifiable_id'   => (string) $to->getKey(),
            'data'            => json_encode($notification->toDatabase($to), JSON_UNESCAPED_UNICODE),
            'read_at'         => $read ? $this->notAfterNow($at->copy()->addHours(2)) : null,
            'created_at'      => $at,
            'updated_at'      => $at,
        ]);

        $this->count++;
    }

    private function request(string $subject): ?LegalRequest
    {
        return LegalRequest::where('subject', $subject)->first();
    }

    private function contractFor(Client $client, ContractStatus $status): ?FeeContract
    {
        return FeeContract::where('client_id', $client->id)->where('status', $status->value)->oldest()->first();
    }
}
