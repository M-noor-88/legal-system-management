<?php

namespace App\Notifications;

use App\Models\LegalRequest;
use App\Notifications\Concerns\ResolvesChannels;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Sent to everyone who can assign advisory requests when one arrives with no
 * owner. Channels follow each recipient's notification preferences.
 */
class LegalRequestSubmittedNotification extends Notification implements ShouldQueue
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
            'type'  => 'legal_request_submitted',
            'title' => 'طلب قانوني جديد بانتظار الإسناد',
            'body'  => "وصل طلب {$this->request->request_number} — «{$this->request->subject}»{$this->clientSuffix()} ولم يُسند بعد",
            'link'  => "/advisory/requests/{$this->request->id}",
        ];
    }

    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject("طلب قانوني جديد — {$this->request->request_number}")
            ->greeting("مرحباً {$notifiable->name}")
            ->line("وصل طلب قانوني جديد {$this->request->request_number} بعنوان «{$this->request->subject}»{$this->clientSuffix()}.")
            ->line('الطلب غير مُسند حتى الآن ولن يظهر لأي مستشار قبل إسناده.')
            ->action('عرض الطلب', url("/advisory/requests/{$this->request->id}"));
    }

    public function toWhatsApp(object $notifiable): string
    {
        return "📥 طلب قانوني جديد {$this->request->request_number} بانتظار الإسناد: «{$this->request->subject}»";
    }

    public function toSms(object $notifiable): string
    {
        return "طلب قانوني جديد {$this->request->request_number} بانتظار الإسناد";
    }

    private function clientSuffix(): string
    {
        $name = $this->request->client?->name;

        return $name ? " من {$name}" : '';
    }
}
