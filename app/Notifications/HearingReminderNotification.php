<?php

namespace App\Notifications;

use App\Models\Client;
use App\Models\Hearing;
use App\Notifications\Concerns\ResolvesChannels;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Hearing reminder sent the day before a scheduled hearing to the lawyer and,
 * when the portal is active, the client.
 */
class HearingReminderNotification extends Notification implements ShouldQueue
{
    use Queueable, ResolvesChannels;

    public function __construct(public readonly Hearing $hearing) {}

    public function via(object $notifiable): array
    {
        return $this->preferredChannels($notifiable);
    }

    public function toDatabase(object $notifiable): array
    {
        return [
            'type'  => 'hearing_reminder',
            'title' => 'تذكير بجلسة قادمة',
            'body'  => "لديك جلسة {$this->when()} للقضية {$this->caseNumber()}",
            'link'  => $this->link($notifiable),
        ];
    }

    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject("تذكير بجلسة — {$this->caseNumber()}")
            ->greeting("مرحباً {$notifiable->name}")
            ->line("نذكّركم بأن لديكم جلسة {$this->when()} للقضية {$this->caseNumber()}.")
            ->action('عرض الجلسة', url($this->link($notifiable)));
    }

    /**
     * The same reminder goes to the lawyer and the client, each at their own
     * address. The portal has no hearing page — a sitting is shown inside its
     * case — so the client is sent to the case; /hearings/{id} sits behind the
     * staff guard and would only bounce them to the staff sign-in.
     */
    public function link(object $notifiable): string
    {
        if ($notifiable instanceof Client) {
            return $this->hearing->case_id
                ? route('portal.cases.show', $this->hearing->case_id, false)
                : route('portal.hearings.index', [], false);
        }

        return route('hearings.show', $this->hearing->id, false);
    }

    public function toWhatsApp(object $notifiable): string
    {
        return "⚖️ تذكير: لديك جلسة {$this->when()} للقضية {$this->caseNumber()}";
    }

    public function toSms(object $notifiable): string
    {
        return "تذكير: جلسة {$this->when()} للقضية {$this->caseNumber()}";
    }

    private function when(): string
    {
        return $this->hearing->scheduled_at?->format('Y-m-d H:i') ?? '';
    }

    private function caseNumber(): string
    {
        return $this->hearing->legalCase?->case_number ?? '';
    }
}
