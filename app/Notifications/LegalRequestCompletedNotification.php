<?php

namespace App\Notifications;

use App\Models\LegalRequest;
use App\Notifications\Concerns\ResolvesChannels;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Sent when a request is signed off — to the adviser who did the work and to
 * whoever registered it (often a secretary who owes the client an answer).
 *
 * Also sent to the company when the sign-off was internal, since from their side
 * the request simply becomes finished.
 */
class LegalRequestCompletedNotification extends Notification implements ShouldQueue
{
    use Queueable, ResolvesChannels;

    public function __construct(
        public readonly LegalRequest $request,
        public readonly bool $byClient = false,
    ) {}

    public function via(object $notifiable): array
    {
        return $this->preferredChannels($notifiable);
    }

    public function toDatabase(object $notifiable): array
    {
        return [
            'type'  => 'legal_request_completed',
            'title' => 'اكتمل طلب قانوني',
            'body'  => "{$this->who()} الطلب {$this->request->request_number} — «{$this->request->subject}» وأصبح منجزاً",
            'link'  => $this->link($notifiable),
        ];
    }

    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject("اكتمل الطلب {$this->request->request_number}")
            ->greeting("مرحباً {$notifiable->name}")
            ->line("{$this->who()} الطلب {$this->request->request_number} بعنوان «{$this->request->subject}».")
            ->action('عرض الطلب', url($this->link($notifiable)));
    }

    public function toWhatsApp(object $notifiable): string
    {
        return "✅ اكتمل الطلب {$this->request->request_number}: «{$this->request->subject}»";
    }

    public function toSms(object $notifiable): string
    {
        return "اكتمل الطلب {$this->request->request_number}";
    }

    private function who(): string
    {
        return $this->byClient ? 'اعتمدت الشركة' : 'اعتُمد داخلياً';
    }

    /** The same record lives at two addresses; send each reader to their own. */
    private function link(object $notifiable): string
    {
        return $notifiable instanceof \App\Models\Client
            ? "/portal/requests/{$this->request->id}"
            : "/advisory/requests/{$this->request->id}";
    }
}
