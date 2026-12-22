<?php

namespace App\Notifications;

use App\Models\Client;
use App\Models\LegalRequest;
use App\Notifications\Concerns\ResolvesChannels;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Sent when an advisory request becomes a litigation case (requirement 11).
 *
 * The audience is deliberately narrow. The case's lawyer is NOT notified from
 * here — conversion fires the existing LawyerAssignedToCase, which is the case
 * module's own contract and already tested — and neither is whoever pressed the
 * button. What is left is the people who were carrying the request and now need
 * to know where it went: its adviser, whoever registered it, and the company.
 *
 * Unlike every other advisory notification the link is to a CASE, not a request,
 * because that is where the work continues.
 */
class LegalRequestConvertedNotification extends Notification implements ShouldQueue
{
    use Queueable, ResolvesChannels;

    public function __construct(public readonly LegalRequest $request) {}

    public function via(object $notifiable): array
    {
        return $this->preferredChannels($notifiable);
    }

    public function toDatabase(object $notifiable): array
    {
        return [
            'type'  => 'legal_request_converted',
            'title' => 'تحوّل طلب قانوني إلى قضية',
            'body'  => "الطلب {$this->request->request_number} — «{$this->request->subject}» "
                ."أصبح القضية {$this->caseNumber()}",
            'link'  => $this->link($notifiable),
        ];
    }

    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject("تحوّل الطلب {$this->request->request_number} إلى القضية {$this->caseNumber()}")
            ->greeting("مرحباً {$notifiable->name}")
            ->line("الطلب {$this->request->request_number} بعنوان «{$this->request->subject}» "
                ."تحوّل إلى القضية {$this->caseNumber()}، وانتقلت مرفقاته ومهامه إليها.")
            ->action('عرض القضية', url($this->link($notifiable)));
    }

    public function toWhatsApp(object $notifiable): string
    {
        return "⚖️ تحوّل الطلب {$this->request->request_number} إلى القضية {$this->caseNumber()}";
    }

    public function toSms(object $notifiable): string
    {
        return "تحوّل الطلب {$this->request->request_number} إلى القضية {$this->caseNumber()}";
    }

    private function caseNumber(): string
    {
        return $this->request->case?->case_number ?? '';
    }

    /**
     * Both readers get the case, each at their own address. Falling back to the
     * request keeps the notification useful if the case was deleted since —
     * `case_id` is ON DELETE SET NULL, so a dangling link is possible.
     */
    private function link(object $notifiable): string
    {
        $case = $this->request->case;

        if ($case === null) {
            return $notifiable instanceof Client
                ? "/portal/requests/{$this->request->id}"
                : "/advisory/requests/{$this->request->id}";
        }

        return $notifiable instanceof Client
            ? "/portal/cases/{$case->id}"
            : "/cases/{$case->id}";
    }
}
