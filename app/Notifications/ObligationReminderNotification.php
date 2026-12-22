<?php

namespace App\Notifications;

use App\Models\Obligation;
use App\Notifications\Concerns\ResolvesChannels;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * The advance warning on a company obligation (D-13) — a licence renewal, a
 * statutory reply, a standing meeting.
 *
 * The link carries `?focus=` rather than pointing at a detail page, because the
 * obligation has none: the entity is ten fields and its own screen would be a
 * form you cannot edit. The list filtered to one row lands on the thing itself
 * AND puts the close button right beside it, which is what the recipient
 * actually came to do.
 */
class ObligationReminderNotification extends Notification implements ShouldQueue
{
    use Queueable, ResolvesChannels;

    public function __construct(public readonly Obligation $obligation) {}

    public function via(object $notifiable): array
    {
        return $this->preferredChannels($notifiable);
    }

    public function toDatabase(object $notifiable): array
    {
        return [
            'type'  => 'obligation_reminder',
            'title' => 'اقترب موعد التزام',
            'body'  => $this->line(),
            'link'  => "/advisory/obligations?focus={$this->obligation->id}",
        ];
    }

    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject("تذكير بالتزام — {$this->obligation->title}")
            ->greeting("مرحباً {$notifiable->name}")
            ->line($this->line())
            ->action('عرض الالتزام', url("/advisory/obligations?focus={$this->obligation->id}"));
    }

    public function toWhatsApp(object $notifiable): string
    {
        return '📅 '.$this->line();
    }

    public function toSms(object $notifiable): string
    {
        return $this->line();
    }

    private function line(): string
    {
        $company = $this->obligation->client?->company_name ?: $this->obligation->client?->name;
        $suffix  = $company ? " ({$company})" : '';

        return "الالتزام «{$this->obligation->title}» يستحق في {$this->due()}{$suffix}";
    }

    private function due(): string
    {
        return $this->obligation->due_date?->format('Y-m-d') ?? '';
    }
}
