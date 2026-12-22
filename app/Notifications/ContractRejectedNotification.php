<?php

namespace App\Notifications;

use App\Models\FeeContract;
use App\Notifications\Concerns\ResolvesChannels;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Sent to the accountant / office manager when a contract is rejected so it
 * can be re-negotiated. Sprint 8 extends this with the client's rejection
 * notes from the portal.
 */
class ContractRejectedNotification extends Notification implements ShouldQueue
{
    use Queueable, ResolvesChannels;

    public function __construct(public readonly FeeContract $contract) {}

    public function via(object $notifiable): array
    {
        return $this->preferredChannels($notifiable);
    }

    public function toDatabase(object $notifiable): array
    {
        $reason = $this->contract->rejection_reason;

        return [
            'type'  => 'contract_rejected',
            'title' => 'تم رفض عقد الأتعاب',
            'body'  => "تم رفض العقد {$this->contract->contract_number} — يلزم إعادة التفاوض"
                . ($reason ? " · السبب: {$reason}" : ''),
            'link'  => "/finance/contracts/{$this->contract->id}",
        ];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $mail = (new MailMessage)
            ->subject("رفض العقد {$this->contract->contract_number}")
            ->greeting("مرحباً {$notifiable->name}")
            ->line("تم رفض العقد {$this->contract->contract_number}. يُرجى التواصل مع العميل لإعادة التفاوض.");

        if ($this->contract->rejection_reason) {
            $mail->line("سبب الرفض الذي ذكره العميل: {$this->contract->rejection_reason}");
        }

        return $mail->action('عرض العقد', url("/finance/contracts/{$this->contract->id}"));
    }

    public function toWhatsApp(object $notifiable): string
    {
        return "⚠️ تم رفض العقد {$this->contract->contract_number} — يلزم إعادة التفاوض";
    }

    public function toSms(object $notifiable): string
    {
        return "تم رفض العقد {$this->contract->contract_number}";
    }
}
