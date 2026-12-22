<?php

namespace App\Jobs;

use App\Models\FeeContract;
use App\Notifications\ContractApprovalNotification;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;

/**
 * Notifies the client that a new fee contract awaits their review/approval.
 */
class SendContractToClientJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries   = 3;
    public int $backoff = 60;

    public function __construct(public readonly FeeContract $contract) {}

    public function handle(): void
    {
        $contract = FeeContract::with('client')->find($this->contract->getKey());

        $contract?->client?->notify(new ContractApprovalNotification($contract));
    }
}
