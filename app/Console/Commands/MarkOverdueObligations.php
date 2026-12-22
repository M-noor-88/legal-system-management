<?php

namespace App\Console\Commands;

use App\Enums\ObligationStatus;
use App\Models\Obligation;
use Illuminate\Console\Command;

class MarkOverdueObligations extends Command
{
    protected $signature   = 'obligations:mark-overdue';
    protected $description = 'Mark obligations past their due date as overdue';

    /**
     * One UPDATE statement, not a loop over rows — the same shape as
     * UpdateOverdueTasks. The cost is constant however many companies the firm
     * carries, which matters here because this runs every night forever.
     *
     * Only `open` rows move: `done` and `cancelled` are settled, and a row
     * already `overdue` has nothing to change.
     */
    public function handle(): int
    {
        $count = Obligation::where('due_date', '<', today())
            ->where('status', ObligationStatus::Open->value)
            ->update(['status' => ObligationStatus::Overdue->value]);

        $this->info("Marked {$count} obligation(s) as overdue.");

        return self::SUCCESS;
    }
}
