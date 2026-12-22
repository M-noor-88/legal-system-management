<?php

namespace App\Console\Commands;

use App\Models\LegalCase;
use App\Models\Receipt;
use Illuminate\Console\Command;
use Illuminate\Support\Carbon;

/**
 * Lightweight monthly summary. Sprint 9 expands this into full report
 * generation + emailing; for now it computes and logs last month's headline
 * figures so the scheduled hook is active and verifiable.
 */
class GenerateMonthlyReport extends Command
{
    protected $signature   = 'reports:monthly';
    protected $description = 'Generate the monthly summary of collections and case activity';

    public function handle(): int
    {
        $start = Carbon::now()->subMonthNoOverflow()->startOfMonth();
        $end   = Carbon::now()->subMonthNoOverflow()->endOfMonth();

        $collected = (float) Receipt::whereBetween('paid_at', [$start->toDateString(), $end->toDateString()])
            ->sum('amount_collected');

        $newCases = LegalCase::whereBetween('created_at', [$start, $end])->count();

        $this->info(sprintf(
            'Monthly report %s: collected %s SAR across receipts; %d new case(s).',
            $start->format('Y-m'),
            number_format($collected, 2),
            $newCases,
        ));

        return self::SUCCESS;
    }
}
