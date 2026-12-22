<?php

namespace App\Notifications;

use App\Models\LegalRequest;
use App\Notifications\Concerns\ResolvesChannels;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Sent to everyone who may sign off advisory work when a request reaches the
 * internal review stage. Without it the adviser has to chase their reviewer by
 * hand, which is how a request sits at `under_review` for a week.
 */
class LegalRequestReviewRequestedNotification extends Notification implements ShouldQueue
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
            'type'  => 'legal_request_review_requested',
            'title' => 'طلب قانوني بانتظار اعتمادك',
            'body'  => "أنهى {$this->adviser()} العمل على الطلب {$this->request->request_number} — «{$this->request->subject}» وينتظر اعتمادك",
            'link'  => "/advisory/requests/{$this->request->id}",
        ];
    }

    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject("طلب بانتظار اعتمادك — {$this->request->request_number}")
            ->greeting("مرحباً {$notifiable->name}")
            ->line("أنهى {$this->adviser()} العمل على الطلب {$this->request->request_number} بعنوان «{$this->request->subject}».")
            ->line('يمكنك اعتماده وإنجازه، أو إعادته للتنفيذ مع بيان السبب.')
            ->action('مراجعة الطلب', url("/advisory/requests/{$this->request->id}"));
    }

    public function toWhatsApp(object $notifiable): string
    {
        return "🔎 الطلب {$this->request->request_number} بانتظار اعتمادك: «{$this->request->subject}»";
    }

    public function toSms(object $notifiable): string
    {
        return "الطلب {$this->request->request_number} بانتظار اعتمادك";
    }

    private function adviser(): string
    {
        return $this->request->assignee?->name ?? 'المستشار';
    }
}
