<?php

namespace App\Console\Commands;

use App\Jobs\SendInvoiceReminderJob;
use Illuminate\Console\Command;

class SendInvoiceReminders extends Command
{
    protected $signature   = 'reminders:invoices';
    protected $description = 'Notify clients of overdue invoices';

    public function handle(): int
    {
        SendInvoiceReminderJob::dispatch();

        $this->info('Invoice reminders dispatched.');

        return self::SUCCESS;
    }
}
