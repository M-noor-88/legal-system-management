<?php

namespace App\Jobs;

use App\Enums\AdvisoryContractStage;
use App\Models\AdvisoryContract;
use App\Models\User;
use App\Notifications\ContractExpiryNotification;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Notification;

/**
 * Warns the office that a contract is coming up for renewal, or running out.
 *
 * ⭐ `$kind` selects WHICH of the contract's two reminder stamps this run reads
 * and writes. A single shared stamp would let whichever notice fired first —
 * always the renewal, since a renewal date precedes an expiry date by nature —
 * silence the other permanently, and the contract would lapse without a word
 * (ق-3).
 *
 * Guard order matches SendHearingReminderJob exactly: re-fetch, idempotency,
 * liveness, window, notify, stamp last.
 */
class SendContractExpiryReminderJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries   = 3;
    public int $backoff = 60;

    public function __construct(
        public readonly AdvisoryContract $contract,
        public readonly string $kind = ContractExpiryNotification::EXPIRY,
    ) {}

    public function handle(): void
    {
        $contract = AdvisoryContract::with(['client'])->find($this->contract->getKey());

        if (! $contract) {
            return;
        }

        $isRenewal = $this->kind === ContractExpiryNotification::RENEWAL;
        $stamp     = $isRenewal ? 'renewal_reminder_sent_at' : 'expiry_reminder_sent_at';
        $date      = $isRenewal ? $contract->renewal_date : $contract->end_date;

        // Idempotency — never chase the same date twice.
        if ($contract->{$stamp} !== null) {
            return;
        }

        // Nothing to warn about — and only a SIGNED contract is in force. An
        // archived one is out of service; a draft or reviewed one carries
        // proposed dates, not terms (the same bound as the dispatching scopes,
        // re-checked here because the stage may have moved since dispatch).
        if (! $date || $contract->stage !== AdvisoryContractStage::Signed) {
            return;
        }

        // Past it already — that is the expiry sweep's business, not a warning's.
        if ($date->copy()->startOfDay()->lt(now()->startOfDay())) {
            return;
        }

        // Window gate — don't send earlier than `reminder_days` before the date.
        $windowStart = $date->copy()->startOfDay()->subDays(max(0, (int) $contract->reminder_days));

        if (now()->lt($windowStart)) {
            return;
        }

        $recipients = $this->recipients($contract);

        if ($recipients->isEmpty()) {
            // Nobody to tell. Leave the stamp alone so the contract is picked up
            // again tomorrow — by then somebody may have been put on the team,
            // and a silently consumed stamp would mean the warning is gone for
            // good.
            return;
        }

        Notification::send($recipients, new ContractExpiryNotification($contract, $this->kind));

        $contract->forceFill([$stamp => now()])->save();
    }

    /**
     * The company's standing legal team, and everyone who manages contracts when
     * it has none.
     *
     * The fallback is the point: a company with no legal team assigned is more
     * at risk of a contract lapsing, not less, so «nobody is on this file» must
     * not translate into «nobody is told». Same reasoning as the three layers
     * D-04 built around unassigned requests.
     *
     * @return \Illuminate\Support\Collection<int, User>
     */
    private function recipients(AdvisoryContract $contract): \Illuminate\Support\Collection
    {
        $team = User::query()
            ->where('is_active', true)
            ->whereIn('id', fn ($q) => $q
                ->select('user_id')
                ->from('client_legal_team')
                ->where('client_id', $contract->client_id))
            ->get();

        if ($team->isNotEmpty()) {
            return $team;
        }

        return User::withPermission('advisory.contracts.manage', includeSuper: true)->get();
    }
}
