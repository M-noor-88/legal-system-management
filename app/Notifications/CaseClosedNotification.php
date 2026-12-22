<?php

namespace App\Notifications;

use App\Models\Client;
use App\Models\LegalCase;
use App\Notifications\Concerns\ResolvesChannels;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class CaseClosedNotification extends Notification implements ShouldQueue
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
            'type'  => 'case_closed',
            'title' => 'تم إغلاق قضيتك',
            'body'  => "تم إغلاق القضية {$this->case->case_number}: {$this->case->subject}",
            'link'  => $this->link($notifiable),
        ];
    }

    /**
     * Each reader at their own address: a client cannot open the staff file
     * (/cases/{id} sits behind the `web` guard), so the bell must send them to
     * the portal's copy instead.
     */
    public function link(object $notifiable): string
    {
        return $notifiable instanceof Client
            ? route('portal.cases.show', $this->case->id, false)
            : route('cases.show', $this->case->id, false);
    }

    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject("إغلاق القضية {$this->case->case_number}")
            ->greeting("مرحباً {$notifiable->name}")
            ->line("نفيدكم بإغلاق القضية {$this->case->case_number}: {$this->case->subject}.")
            ->line('شكراً لثقتكم بمكتبنا.');
    }

    public function toWhatsApp(object $notifiable): string
    {
        return "تم إغلاق القضية {$this->case->case_number}: {$this->case->subject}";
    }

    public function toSms(object $notifiable): string
    {
        return "تم إغلاق القضية {$this->case->case_number}";
    }
}
