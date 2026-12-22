<?php

namespace App\Notifications;

use App\Models\Invoice;
use App\Models\Receipt;
use App\Notifications\Concerns\ResolvesChannels;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Sent to the accountant when a payment is recorded. Reused in Sprint 8 to
 * also notify the client that their invoice was settled.
 */
class PaymentConfirmedNotification extends Notification implements ShouldQueue
{
    use Queueable, ResolvesChannels;

    public function __construct(
        public readonly Receipt $receipt,
        public readonly Invoice $invoice,
    ) {}

    public function via(object $notifiable): array
    {
        return $this->preferredChannels($notifiable);
    }

    public function toDatabase(object $notifiable): array
    {
        return [
            'type'  => 'payment_received',
            'title' => 'تم تسجيل سداد',
            'body'  => "تم تسجيل سند القبض {$this->receipt->receipt_number} بمبلغ {$this->amount()} ريال على الفاتورة {$this->invoice->invoice_number}",
            'link'  => "/finance/invoices/{$this->invoice->id}",
        ];
    }

    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject("سداد على الفاتورة {$this->invoice->invoice_number}")
            ->greeting("مرحباً {$notifiable->name}")
            ->line("تم تسجيل سند القبض {$this->receipt->receipt_number} بمبلغ {$this->amount()} ريال على الفاتورة {$this->invoice->invoice_number}.")
            ->action('عرض الفاتورة', url("/finance/invoices/{$this->invoice->id}"));
    }

    public function toWhatsApp(object $notifiable): string
    {
        return "💰 تم تسجيل سداد {$this->amount()} ريال على الفاتورة {$this->invoice->invoice_number}";
    }

    public function toSms(object $notifiable): string
    {
        return "تم تسجيل سداد على الفاتورة {$this->invoice->invoice_number}";
    }

    private function amount(): string
    {
        return number_format((float) $this->receipt->amount_collected, 2);
    }
}
