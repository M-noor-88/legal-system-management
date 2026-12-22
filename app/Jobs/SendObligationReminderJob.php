<?php

namespace App\Jobs;

use App\Enums\ObligationStatus;
use App\Models\Obligation;
use App\Models\User;
use App\Notifications\ObligationReminderNotification;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Notification;

/**
 * Reminds whoever is responsible that an obligation is coming due (D-13).
 *
 * A literal copy of SendTaskReminderJob's shape and guard order — re-fetch,
 * idempotency, liveness, window, notify, stamp last — because the problem is
 * literally the same one and a second dialect of it would be a second set of
 * bugs.
 */
class SendObligationReminderJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries   = 3;
    public int $backoff = 60;

    public function __construct(public readonly Obligation $obligation) {}

    public function handle(): void
    {
        $obligation = Obligation::with(['responsible', 'client'])->find($this->obligation->getKey());

        if (! $obligation) {
            return;
        }

        // Idempotency — never remind twice for the same obligation.
        if ($obligation->reminder_sent_at !== null) {
            return;
        }

        // Only live obligations with a date get reminders.
        if ($obligation->status !== ObligationStatus::Open || ! $obligation->due_date) {
            return;
        }

        $due = $obligation->due_date->copy()->startOfDay();

        // Past due — that is the overdue sweep's job, not the reminder's.
        if ($due->lt(now()->startOfDay())) {
            return;
        }

        // Window gate — don't send earlier than `reminder_days` before the date.
        $windowStart = $due->copy()->subDays(max(0, (int) $obligation->reminder_days));

        if (now()->lt($windowStart)) {
            return;
        }

        $recipients = $this->recipients($obligation);

        if ($recipients->isEmpty()) {
            // Leave the stamp unset so tomorrow's run tries again — see the same
            // reasoning in SendContractExpiryReminderJob.
            return;
        }

        Notification::send($recipients, new ObligationReminderNotification($obligation));

        $obligation->forceFill(['reminder_sent_at' => now()])->save();
    }

    /**
     * The responsible officer — or, when nobody was named, everyone who manages
     * obligations. An unowned deadline is the one most likely to be missed, so
     * it must not also be the one nobody hears about.
     *
     * @return \Illuminate\Support\Collection<int, User>
     */
    private function recipients(Obligation $obligation): \Illuminate\Support\Collection
    {
        $responsible = $obligation->responsible;

        if ($responsible && $responsible->is_active) {
            return collect([$responsible]);
        }

        return User::withPermission('advisory.obligations.manage', includeSuper: true)->get();
    }
}
