<?php

namespace App\Notifications;

use App\Models\LegalRequest;
use App\Notifications\Concerns\ResolvesChannels;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Sent to the company when the office finishes a request that needs their
 * sign-off. This is the only thing that can end `pending_client`, which is why
 * the transition itself refuses to run for a client whose portal is switched
 * off — see LegalRequestService::assertTargetInvariants().
 */
class LegalRequestClientApprovalNotification extends Notification implements ShouldQueue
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
            'type'  => 'legal_request_awaiting_client',
            'title' => 'طلب قانوني بانتظار اعتمادكم',
            'body'  => "أنهى المكتب العمل على الطلب {$this->request->request_number} — «{$this->request->subject}» وينتظر اعتمادكم",
            'link'  => "/portal/requests/{$this->request->id}",
        ];
    }

    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject("طلب بانتظار اعتمادكم — {$this->request->request_number}")
            ->greeting("مرحباً {$notifiable->name}")
            ->line("أنهى المكتب العمل على الطلب {$this->request->request_number} بعنوان «{$this->request->subject}».")
            ->line('يمكنكم اعتماده أو إعادته إلينا مع ملاحظاتكم من خلال البوابة.')
            ->action('مراجعة الطلب', url("/portal/requests/{$this->request->id}"));
    }

    public function toWhatsApp(object $notifiable): string
    {
        return "📝 الطلب {$this->request->request_number} بانتظار اعتمادكم: «{$this->request->subject}»";
    }

    public function toSms(object $notifiable): string
    {
        return "الطلب {$this->request->request_number} بانتظار اعتمادكم";
    }
}
