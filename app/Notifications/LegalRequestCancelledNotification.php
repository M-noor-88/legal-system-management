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
 * A request was cancelled — sent to the company when the OFFICE cancelled it
 * (from their side the question simply stopped being worked on), and to the
 * assignee when somebody else cancelled the request they were carrying.
 */
class LegalRequestCancelledNotification extends Notification implements ShouldQueue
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
            'type'  => 'legal_request_cancelled',
            'title' => 'أُلغي طلب قانوني',
            'body'  => "{$this->who()} الطلب {$this->request->request_number} — «{$this->request->subject}»",
            'link'  => $this->link($notifiable),
        ];
    }

    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject("أُلغي الطلب {$this->request->request_number}")
            ->greeting("مرحباً {$notifiable->name}")
            ->line("{$this->who()} الطلب {$this->request->request_number} بعنوان «{$this->request->subject}».")
            ->action('عرض الطلب', url($this->link($notifiable)));
    }

    public function toWhatsApp(object $notifiable): string
    {
        return "أُلغي الطلب {$this->request->request_number}: «{$this->request->subject}»";
    }

    public function toSms(object $notifiable): string
    {
        return "أُلغي الطلب {$this->request->request_number}";
    }

    private function who(): string
    {
        return $this->byClient ? 'سحبت الشركة' : 'ألغى المكتب';
    }

    /** The same record lives at two addresses; send each reader to their own. */
    private function link(object $notifiable): string
    {
        return $notifiable instanceof Client
            ? "/portal/requests/{$this->request->id}"
            : "/advisory/requests/{$this->request->id}";
    }
}
