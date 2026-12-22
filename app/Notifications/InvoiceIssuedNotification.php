<?php

namespace App\Notifications;

use App\Domain\Finance\Services\InvoiceService;
use App\Models\Invoice;
use App\Notifications\Concerns\ResolvesChannels;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Sent to the client when a tax invoice is issued. The email attaches the
 * ZATCA PDF when it can be rendered.
 */
class InvoiceIssuedNotification extends Notification implements ShouldQueue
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
            'type'  => 'invoice_issued',
            'title' => 'صدرت فاتورة جديدة',
            'body'  => "صدرت الفاتورة {$this->invoice->invoice_number} بمبلغ {$this->amount()} ريال",
            'link'  => "/portal/invoices/{$this->invoice->id}",
        ];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $mail = (new MailMessage)
            ->subject("فاتورة ضريبية جديدة — {$this->invoice->invoice_number}")
            ->greeting("مرحباً {$notifiable->name}")
            ->line("صدرت لكم فاتورة ضريبية برقم {$this->invoice->invoice_number} بمبلغ {$this->amount()} ريال.")
            ->line("تاريخ الاستحقاق: {$this->invoice->due_at?->format('Y-m-d')}.")
            ->action('عرض الفاتورة', url("/portal/invoices/{$this->invoice->id}"));

        try {
            $pdf = app(InvoiceService::class)->generatePdf($this->invoice);
            $mail->attachData($pdf, "{$this->invoice->invoice_number}.pdf", ['mime' => 'application/pdf']);
        } catch (\Throwable $e) {
            // PDF is best-effort — the email still goes out without it.
        }

        return $mail;
    }

    public function toWhatsApp(object $notifiable): string
    {
        return "🧾 صدرت الفاتورة {$this->invoice->invoice_number} بمبلغ {$this->amount()} ريال";
    }

    public function toSms(object $notifiable): string
    {
        return "صدرت الفاتورة {$this->invoice->invoice_number} بمبلغ {$this->amount()} ريال";
    }

    private function amount(): string
    {
        return number_format((float) $this->invoice->total, 2);
    }
}
