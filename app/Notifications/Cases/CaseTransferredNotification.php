<?php

namespace App\Notifications\Cases;

use App\Models\LegalCase;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Notification;

/**
 * Tells the lawyer a case was taken off them — the new lawyer hears it through
 * LawyerAssignedToCase / CaseAssignedNotification. Bell only: it is a heads-up,
 * not an action the recipient must take.
 */
class CaseTransferredNotification extends Notification implements ShouldQueue
{
    use Queueable;

    public function __construct(
        public readonly LegalCase $case,
        public readonly string $toName,
        public readonly bool $workMoved,
    ) {}

    public function via(object $notifiable): array
    {
        return ['database'];
    }

    public function toDatabase(object $notifiable): array
    {
        $body = "نُقلت القضية {$this->case->case_number} إلى {$this->toName}";
        $body .= $this->workMoved ? '، ومعها جلساتها القادمة ومهامها المفتوحة المسندة إليك.' : '.';

        // A lawyer who saw the case only as its lawyer (scope `own`) can no
        // longer open it — a link would land on a 403.
        $canOpen = method_exists($notifiable, 'can') && $notifiable->can('view', $this->case);

        return [
            'type'  => 'case_transferred',
            'title' => 'نُقلت قضية منك',
            'body'  => $body,
            'link'  => $canOpen ? "/cases/{$this->case->id}" : null,
        ];
    }
}
