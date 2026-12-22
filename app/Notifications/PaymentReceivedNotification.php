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
 * Sprint 8 — Gap #3: confirms to the CLIENT (in the portal) that a payment was
 * recorded against their invoice. When the invoice is fully settled the message
 * reflects that; otherwise it reports the remaining balance.
 */
class PaymentReceivedNotification extends Notification implements ShouldQueue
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
            'title' => $this->isFullyPaid() ? 'تم سداد فاتورتك بالكامل' : 'تم استلام دفعتك',
            'body'  => $this->summary(),
            'link'  => "/portal/invoices/{$this->invoice->id}",
        ];
    }

    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject("تأكيد استلام دفعة — الفاتورة {$this->invoice->invoice_number}")
            ->greeting("مرحباً {$notifiable->name}")
            ->line($this->summary())
            ->action('عرض الفاتورة', url("/portal/invoices/{$this->invoice->id}"))
            ->line('شكراً لتعاملكم معنا.');
    }

    public function toWhatsApp(object $notifiable): string
    {
        return "✅ استلمنا دفعتك بمبلغ {$this->amount($this->receipt->amount_collected)} ريال على الفاتورة {$this->invoice->invoice_number}";
    }

    public function toSms(object $notifiable): string
    {
        return "تم استلام دفعتك على الفاتورة {$this->invoice->invoice_number}";
    }

    private function summary(): string
    {
        $paid = $this->amount($this->receipt->amount_collected);

        if ($this->isFullyPaid()) {
            return "تم استلام دفعتك بمبلغ {$paid} ريال، وبذلك تم سداد الفاتورة {$this->invoice->invoice_number} بالكامل.";
        }

        $remaining = $this->amount($this->remaining());

        return "تم استلام دفعتك بمبلغ {$paid} ريال على الفاتورة {$this->invoice->invoice_number}. المبلغ المتبقي: {$remaining} ريال.";
    }

    private function remaining(): float
    {
        $paid = round((float) $this->invoice->receipts()->sum('amount_collected'), 2);

        return max(0, round((float) $this->invoice->total - $paid, 2));
    }

    private function isFullyPaid(): bool
    {
        return $this->remaining() <= 0.0;
    }

    private function amount(float|string $value): string
    {
        return number_format((float) $value, 2);
    }
}
