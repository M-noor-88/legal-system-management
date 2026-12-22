<?php

namespace App\Notifications;

use App\Models\FeeContract;
use App\Notifications\Concerns\ResolvesChannels;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Sent to the accountant / office manager once a client approves a contract —
 * the first installment can now be invoiced.
 */
class ContractApprovedNotification extends Notification implements ShouldQueue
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
            'type'  => 'contract_approved',
            'title' => 'تم اعتماد عقد الأتعاب',
            'body'  => "أصبح العقد {$this->contract->contract_number} سارياً — يمكن إصدار الفاتورة الأولى",
            'link'  => "/finance/contracts/{$this->contract->id}",
        ];
    }

    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject("اعتماد العقد {$this->contract->contract_number}")
            ->greeting("مرحباً {$notifiable->name}")
            ->line("أصبح العقد {$this->contract->contract_number} سارياً — يمكنك الآن إصدار الفاتورة الأولى.")
            ->action('عرض العقد', url("/finance/contracts/{$this->contract->id}"));
    }

    public function toWhatsApp(object $notifiable): string
    {
        return "✅ أصبح العقد {$this->contract->contract_number} سارياً — يمكن إصدار الفاتورة";
    }

    public function toSms(object $notifiable): string
    {
        return "أصبح العقد {$this->contract->contract_number} سارياً";
    }
}
