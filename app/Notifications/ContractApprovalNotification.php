<?php

namespace App\Notifications;

use App\Models\FeeContract;
use App\Notifications\Concerns\ResolvesChannels;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Sent to the client when a fee contract is created — asks them to review
 * and approve it from the portal (Sprint 8).
 */
class ContractApprovalNotification extends Notification implements ShouldQueue
{
    use Queueable, ResolvesChannels;

    public function __construct(public readonly FeeContract $contract) {}

    public function via(object $notifiable): array
    {
        return $this->preferredChannels($notifiable);
    }

    public function toDatabase(object $notifiable): array
    {
        return [
            'type'  => 'contract_awaiting_approval',
            'title' => 'عقد أتعاب بانتظار موافقتك',
            'body'  => "لديك عقد أتعاب جديد {$this->contract->contract_number} بانتظار مراجعتك وموافقتك",
            'link'  => "/portal/contracts/{$this->contract->id}",
        ];
    }

    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject("عقد أتعاب بانتظار موافقتك — {$this->contract->contract_number}")
            ->greeting("مرحباً {$notifiable->name}")
            ->line("لديك عقد أتعاب جديد {$this->contract->contract_number} بانتظار مراجعتك وموافقتك.")
            ->action('مراجعة العقد', url("/portal/contracts/{$this->contract->id}"));
    }

    public function toWhatsApp(object $notifiable): string
    {
        return "📄 لديك عقد أتعاب {$this->contract->contract_number} بانتظار موافقتك";
    }

    public function toSms(object $notifiable): string
    {
        return "لديك عقد أتعاب {$this->contract->contract_number} بانتظار موافقتك";
    }
}
