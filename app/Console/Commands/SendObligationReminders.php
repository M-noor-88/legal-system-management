<?php

namespace App\Console\Commands;

use App\Jobs\SendObligationReminderJob;
use App\Models\Obligation;
use Illuminate\Console\Command;

class SendObligationReminders extends Command
{
    protected $signature   = 'reminders:obligations';
    protected $description = 'Dispatch reminder jobs for obligations whose reminder window has arrived and were not reminded yet';

    public function handle(): int
    {
        $count = 0;

        // chunkById(200), not get() (§2.8). Obligations run to thousands across
        // dozens of companies once recurrence has been generating cycles for a
        // year or two, which is exactly the case SendHearingReminders' get() was
        // never written for. chunkById returns no total, hence the counter.
        Obligation::dueForReminder()->chunkById(200, function ($obligations) use (&$count) {
            foreach ($obligations as $obligation) {
                SendObligationReminderJob::dispatch($obligation);
                $count++;
            }
        });

        $this->info("Dispatched reminders for {$count} obligation(s).");

        return self::SUCCESS;
    }
}
