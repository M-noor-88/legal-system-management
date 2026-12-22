<?php

namespace App\Console\Commands;

use App\Jobs\EscalateUnassignedRequestJob;
use App\Models\LegalRequest;
use Illuminate\Console\Command;

/**
 * The third and last layer of D-04: nothing arrives and is then forgotten.
 *
 * An unassigned request is invisible to every scope-'own' adviser — `assigned_to
 * = me` never matches NULL — so if the arrival notification is missed and nobody
 * opens the «غير معيّنة» filter, a company's request sits unanswered with no
 * symptom anywhere. This comes back after a grace period and says it again.
 */
class FlagUnassignedRequests extends Command
{
    protected $signature   = 'advisory:flag-unassigned {--days=2 : Grace period before a request is chased}';
    protected $description = 'Escalate legal requests that have been waiting for assignment longer than the grace period';

    public function handle(): int
    {
        $days  = max(0, (int) $this->option('days'));
        $count = 0;

        // chunkById(200) (§2.8). The backlog should be a handful, but "should be"
        // is the assumption this command exists to check — a queue that grew
        // unnoticed for a month is precisely when it must not load everything.
        LegalRequest::dueForEscalation($days)->chunkById(200, function ($requests) use (&$count) {
            foreach ($requests as $request) {
                EscalateUnassignedRequestJob::dispatch($request);
                $count++;
            }
        });

        $this->info("Dispatched escalations for {$count} unassigned request(s).");

        return self::SUCCESS;
    }
}
