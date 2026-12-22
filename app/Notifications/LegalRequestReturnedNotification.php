<?php

namespace App\Notifications;

use App\Models\LegalRequest;
use App\Notifications\Concerns\ResolvesChannels;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Sent to the adviser when a request comes back to them for rework — from the
 * internal reviewer or from the company itself.
 *
 * `$byClient` decides the wording. "The office returned it" and "the company
 * returned it" call for different next steps, and a single vague sentence would
 * make the adviser open the request to find out which.
 */
class LegalRequestReturnedNotification extends Notification implements ShouldQueue
{
    use Queueable, ResolvesChannels;

    public function __construct(
        public readonly LegalRequest $request,
        public readonly ?string $reason = null,
        public readonly bool $byClient = false,
    ) {}

    public function via(object $notifiable): array
    {
        return $this->preferredChannels($notifiable);
    }

    public function toDatabase(object $notifiable): array
    {
        return [
            'type'  => 'legal_request_returned',
            'title' => $this->byClient ? 'أعادت الشركة طلباً إليك' : 'أُعيد إليك طلب للتنفيذ',
            'body'  => "{$this->who()} الطلب {$this->request->request_number} — «{$this->request->subject}»{$this->reasonSuffix()}",
            'link'  => "/advisory/requests/{$this->request->id}",
        ];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $mail = (new MailMessage)
            ->subject("أُعيد الطلب {$this->request->request_number} إلى التنفيذ")
            ->greeting("مرحباً {$notifiable->name}")
            ->line("{$this->who()} الطلب {$this->request->request_number} بعنوان «{$this->request->subject}».");

        if ($this->reason) {
            $mail->line("السبب: {$this->reason}");
        }

        return $mail->action('فتح الطلب', url("/advisory/requests/{$this->request->id}"));
    }

    public function toWhatsApp(object $notifiable): string
    {
        return "↩️ {$this->who()} الطلب {$this->request->request_number}{$this->reasonSuffix()}";
    }

    public function toSms(object $notifiable): string
    {
        return "{$this->who()} الطلب {$this->request->request_number} إلى التنفيذ";
    }

    private function who(): string
    {
        return $this->byClient ? 'أعادت الشركة' : 'أعاد المكتب';
    }

    private function reasonSuffix(): string
    {
        return $this->reason ? " — السبب: {$this->reason}" : '';
    }
}
