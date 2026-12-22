<?php

namespace App\Notifications;

use App\Models\LegalCase;
use App\Notifications\Concerns\ResolvesChannels;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class CaseAssignedNotification extends Notification implements ShouldQueue
{
    use Queueable, ResolvesChannels;

    public function __construct(public readonly LegalCase $case) {}

    public function via(object $notifiable): array
    {
        return $this->preferredChannels($notifiable);
    }

    public function toDatabase(object $notifiable): array
    {
        return [
            'type'  => 'case_assigned',
            'title' => 'تم تعيينك على قضية جديدة',
            'body'  => "تم تعيينك محامياً على القضية {$this->case->case_number}: {$this->case->subject}",
            'link'  => "/cases/{$this->case->id}",
        ];
    }

    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject("تعيينك على القضية {$this->case->case_number}")
            ->greeting("مرحباً {$notifiable->name}")
            ->line("تم تعيينك محامياً على القضية {$this->case->case_number}: {$this->case->subject}.")
            ->action('عرض القضية', url("/cases/{$this->case->id}"));
    }

    public function toWhatsApp(object $notifiable): string
    {
        return "⚖️ تم تعيينك على القضية {$this->case->case_number}: {$this->case->subject}";
    }

    public function toSms(object $notifiable): string
    {
        return "تم تعيينك على القضية {$this->case->case_number}";
    }
}
