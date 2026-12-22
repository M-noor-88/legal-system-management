<?php

namespace App\Notifications;

use App\Models\LegalRequest;
use App\Notifications\Concerns\ResolvesChannels;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/** Sent to the adviser a legal request has just been assigned to. */
class LegalRequestAssignedNotification extends Notification implements ShouldQueue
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
            'type'  => 'legal_request_assigned',
            'title' => 'أُسند إليك طلب قانوني',
            'body'  => "أُسند إليك الطلب {$this->request->request_number} — «{$this->request->subject}»{$this->dueSuffix()}",
            'link'  => "/advisory/requests/{$this->request->id}",
        ];
    }

    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject("طلب قانوني مُسند إليك — {$this->request->request_number}")
            ->greeting("مرحباً {$notifiable->name}")
            ->line("أُسند إليك الطلب {$this->request->request_number} بعنوان «{$this->request->subject}»{$this->dueSuffix()}.")
            ->action('عرض الطلب', url("/advisory/requests/{$this->request->id}"));
    }

    public function toWhatsApp(object $notifiable): string
    {
        return "📌 أُسند إليك الطلب {$this->request->request_number}: «{$this->request->subject}»";
    }

    public function toSms(object $notifiable): string
    {
        return "أُسند إليك الطلب القانوني {$this->request->request_number}";
    }

    private function dueSuffix(): string
    {
        $due = $this->request->due_date?->format('Y-m-d');

        return $due ? " (الاستحقاق {$due})" : '';
    }
}
