<?php

namespace App\Jobs;

use App\Enums\InvoiceStatus;
use App\Models\Invoice;
use App\Notifications\InvoiceOverdueNotification;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;

/**
 * Notifies clients of any past-due, unpaid invoice. Robust to the ordering of
 * the `invoices:mark-overdue` command — it filters on the due date directly.
 */
class SendInvoiceReminderJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries   = 3;
    public int $backoff = 60;

    /**
     * Days between two reminders about the same invoice. The job runs every
     * morning; without a pace it notified the client about the same invoice
     * daily, forever.
     */
    public const INTERVAL_DAYS = 7;

    public function handle(): void
    {
        $cutoff = now()->subDays(self::INTERVAL_DAYS);

        Invoice::query()
            ->where('due_at', '<', today()->toDateString())
            ->whereIn('status', [
                InvoiceStatus::Sent->value,
                InvoiceStatus::PartiallyPaid->value,
                InvoiceStatus::Overdue->value,
            ])
            ->where(fn ($q) => $q->whereNull('last_reminder_sent_at')->orWhere('last_reminder_sent_at', '<=', $cutoff))
            ->with('client')
            ->chunkById(100, function ($invoices) {
                foreach ($invoices as $invoice) {
                    if (! $invoice->client) {
                        continue;
                    }

                    $invoice->client->notify(new InvoiceOverdueNotification($invoice));

                    // Stamped quietly: bookkeeping, not a change anybody made
                    // (and not in the audit diff — Invoice::notAudited()).
                    $invoice->forceFill(['last_reminder_sent_at' => now()])->saveQuietly();
                }
            });
    }
}
