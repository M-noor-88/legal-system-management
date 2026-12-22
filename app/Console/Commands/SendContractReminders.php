<?php

namespace App\Console\Commands;

use App\Jobs\SendContractExpiryReminderJob;
use App\Models\AdvisoryContract;
use App\Notifications\ContractExpiryNotification;
use Illuminate\Console\Command;
use Illuminate\Database\Eloquent\Builder;

class SendContractReminders extends Command
{
    protected $signature   = 'reminders:contracts';
    protected $description = 'Dispatch renewal and expiry reminders for advisory contracts entering their reminder window';

    /**
     * TWO independent passes over two different scopes reading two different
     * stamps (ق-3). A contract with both a renewal date and an end date is meant
     * to produce both notices; folding them into one scan and one stamp would
     * mean the renewal notice permanently silences the expiry one.
     */
    public function handle(): int
    {
        $renewals = $this->dispatchFor(
            AdvisoryContract::query()->dueForRenewalReminder(),
            ContractExpiryNotification::RENEWAL,
        );

        $expiries = $this->dispatchFor(
            AdvisoryContract::query()->dueForExpiryReminder(),
            ContractExpiryNotification::EXPIRY,
        );

        $this->info("Dispatched {$renewals} renewal and {$expiries} expiry reminder(s).");

        return self::SUCCESS;
    }

    /**
     * chunkById, not get() (§2.8): hearings are dozens a day, but contracts
     * accumulate across every client company and never leave — a single get()
     * would hold the whole archive in memory on the day a large batch renews.
     * chunkById returns no total, hence the manual counter.
     */
    private function dispatchFor(Builder $query, string $kind): int
    {
        $count = 0;

        $query->chunkById(200, function ($contracts) use ($kind, &$count) {
            foreach ($contracts as $contract) {
                SendContractExpiryReminderJob::dispatch($contract, $kind);
                $count++;
            }
        });

        return $count;
    }
}
