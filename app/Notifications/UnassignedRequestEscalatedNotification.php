<?php

namespace App\Notifications;

use App\Models\LegalRequest;
use App\Notifications\Concerns\ResolvesChannels;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * The second ask: this request has been waiting for an owner since it arrived.
 *
 * Distinct from LegalRequestSubmittedNotification rather than a re-send of it,
 * and the difference is the whole point — the first says "something arrived",
 * this one says "it is still here". A repeat of the arrival notice reads like a
 * duplicate and gets dismissed as one.
 *
 * The age is computed, never hard-coded: the grace period is `--days` on the
 * command and a firm may well set it to five.
 */
class UnassignedRequestEscalatedNotification extends Notification implements ShouldQueue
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
            'type'  => 'legal_request_unassigned_escalated',
            'title' => 'طلب قانوني ما زال بلا إسناد',
            'body'  => "الطلب {$this->request->request_number} — «{$this->request->subject}»{$this->clientSuffix()} "
                ."ينتظر الإسناد منذ {$this->age()} ولا يراه أي مستشار",
            'link'  => "/advisory/requests/{$this->request->id}",
        ];
    }

    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject("طلب بلا إسناد منذ {$this->age()} — {$this->request->request_number}")
            ->greeting("مرحباً {$notifiable->name}")
            ->line("الطلب {$this->request->request_number} بعنوان «{$this->request->subject}»{$this->clientSuffix()} "
                ."وصل منذ {$this->age()} ولم يُسند بعد.")
            ->line('الطلب غير المُسند لا يظهر لأي مستشار، فلن يبدأ العمل عليه قبل إسناده.')
            ->action('إسناد الطلب', url("/advisory/requests/{$this->request->id}"));
    }

    public function toWhatsApp(object $notifiable): string
    {
        return "⏳ الطلب {$this->request->request_number} بلا إسناد منذ {$this->age()}: «{$this->request->subject}»";
    }

    public function toSms(object $notifiable): string
    {
        return "الطلب {$this->request->request_number} بلا إسناد منذ {$this->age()}";
    }

    /** How long it has been waiting, in Arabic — «٣ أيام», «أسبوع». */
    private function age(): string
    {
        return $this->request->created_at
            ?->locale('ar')
            ->diffForHumans(['syntax' => \Carbon\CarbonInterface::DIFF_ABSOLUTE])
            ?? 'مدة';
    }

    private function clientSuffix(): string
    {
        $client = $this->request->client;
        $name   = $client?->company_name ?: $client?->name;

        return $name ? " من {$name}" : '';
    }
}
