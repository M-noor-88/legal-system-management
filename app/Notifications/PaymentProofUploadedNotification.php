<?php

namespace App\Notifications;

use App\Models\Invoice;
use App\Notifications\Concerns\ResolvesChannels;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Sent to the finance team when a client uploads a proof of payment against
 * an invoice — prompting them to review it and register the receipt.
 */
class PaymentProofUploadedNotification extends Notification implements ShouldQueue
{
    use Queueable, ResolvesChannels;

    public function __construct(public readonly Invoice $invoice) {}

    public function via(object $notifiable): array
    {
        return $this->preferredChannels($notifiable);
    }

    public function toDatabase(object $notifiable): array
    {
        return [
            'type'  => 'payment_proof_uploaded',
            'title' => 'إثبات دفع جديد من العميل',
            'body'  => "أرفق العميل إثبات دفع للفاتورة {$this->invoice->invoice_number} — يُرجى المراجعة وتسجيل السند",
            'link'  => "/finance/invoices/{$this->invoice->id}",
        ];
    }

    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject("إثبات دفع جديد — الفاتورة {$this->invoice->invoice_number}")
            ->greeting("مرحباً {$notifiable->name}")
            ->line("أرفق العميل إثبات دفع للفاتورة {$this->invoice->invoice_number}.")
            ->line('يُرجى مراجعته والتحقق من السداد ثم تسجيل سند القبض.')
            ->action('عرض الفاتورة', url("/finance/invoices/{$this->invoice->id}"));
    }

    public function toWhatsApp(object $notifiable): string
    {
        return "📎 أرفق العميل إثبات دفع للفاتورة {$this->invoice->invoice_number} — يُرجى المراجعة";
    }

    public function toSms(object $notifiable): string
    {
        return "إثبات دفع جديد للفاتورة {$this->invoice->invoice_number}";
    }
}
