<?php

namespace App\Notifications;

use App\Models\Client;
use App\Models\Invoice;
use App\Notifications\Concerns\ResolvesChannels;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Reminder sent to the client when one of their invoices is overdue.
 */
class InvoiceOverdueNotification extends Notification implements ShouldQueue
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
            'type'  => 'invoice_overdue',
            'title' => 'فاتورة متأخرة السداد',
            'body'  => "الفاتورة {$this->invoice->invoice_number} بمبلغ {$this->amount()} ريال تجاوزت تاريخ الاستحقاق",
            'link'  => $this->link($notifiable),
        ];
    }

    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject("تذكير بفاتورة متأخرة — {$this->invoice->invoice_number}")
            ->greeting("مرحباً {$notifiable->name}")
            ->line("نذكّركم بأن الفاتورة {$this->invoice->invoice_number} بمبلغ {$this->amount()} ريال قد تجاوزت تاريخ الاستحقاق ({$this->invoice->due_at?->format('Y-m-d')}).")
            ->action('عرض الفاتورة', url($this->link($notifiable)));
    }

    /**
     * Sent to the client today; should a staff member ever be added as a
     * recipient they get the finance screen, never a portal page they cannot
     * open (and vice versa).
     */
    public function link(object $notifiable): string
    {
        return $notifiable instanceof Client
            ? route('portal.invoices.show', $this->invoice->id, false)
            : route('finance.invoices.show', $this->invoice->id, false);
    }

    public function toWhatsApp(object $notifiable): string
    {
        return "⏰ الفاتورة {$this->invoice->invoice_number} ({$this->amount()} ريال) متأخرة السداد";
    }

    public function toSms(object $notifiable): string
    {
        return "الفاتورة {$this->invoice->invoice_number} متأخرة السداد";
    }

    private function amount(): string
    {
        return number_format((float) $this->invoice->total, 2);
    }
}
