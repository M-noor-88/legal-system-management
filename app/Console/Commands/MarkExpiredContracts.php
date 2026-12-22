<?php

namespace App\Console\Commands;

use App\Enums\AdvisoryContractStage;
use App\Models\AdvisoryContract;
use Illuminate\Console\Command;

class MarkExpiredContracts extends Command
{
    protected $signature   = 'contracts:mark-expired';
    protected $description = 'Mark signed advisory contracts past their end date as expired';

    /**
     * One UPDATE statement, same shape as MarkOverdueObligations.
     *
     * ⭐ Only SIGNED contracts expire, and that is the whole content of this
     * command. A draft whose proposed end date has gone by did not "expire" —
     * it was never in force; it is stale, which is a different fact and a
     * different conversation. Marking it expired would fill the «منتهية» figure
     * with documents that never existed as agreements, and the office would stop
     * trusting the figure.
     *
     * `archived` is untouched for the same reason it resists review derivation:
     * out of service is an office decision, and nothing computed overrides it.
     */
    public function handle(): int
    {
        $count = AdvisoryContract::where('stage', AdvisoryContractStage::Signed->value)
            ->whereNotNull('end_date')
            ->where('end_date', '<', today())
            ->update(['stage' => AdvisoryContractStage::Expired->value]);

        $this->info("Marked {$count} contract(s) as expired.");

        return self::SUCCESS;
    }
}
