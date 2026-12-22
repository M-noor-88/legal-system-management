<?php

namespace App\Jobs;

use App\Enums\HearingStatus;
use App\Models\Hearing;
use App\Notifications\HearingReminderNotification;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;

/**
 * Sends a hearing reminder to the assigned lawyer and (when the portal is
 * active) the client. Idempotent and window-gated: it only fires within the
 * `reminder_days` lead time and never twice for the same hearing.
 */
class SendHearingReminderJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries   = 3;
    public int $backoff = 60;

    public function __construct(public readonly Hearing $hearing) {}

    public function handle(): void
    {
        $hearing = Hearing::with(['lawyer', 'legalCase.client'])->find($this->hearing->getKey());

        if (! $hearing) {
            return;
        }

        // Idempotency — never remind twice for the same hearing.
        if ($hearing->reminder_sent_at !== null) {
            return;
        }

        // Only live, upcoming hearings get reminders.
        if ($hearing->status !== HearingStatus::Scheduled || ! $hearing->scheduled_at || $hearing->scheduled_at->isPast()) {
            return;
        }

        // Window gate — don't send earlier than `reminder_days` before the hearing.
        $windowStart = $hearing->scheduled_at->copy()
            ->subDays(max(0, (int) $hearing->reminder_days))
            ->startOfDay();

        if (now()->lt($windowStart)) {
            return;
        }

        // A closed case's sittings are not reminded — closing cancels the
        // upcoming ones, and anything left is not worth a client's alarm.
        if (! $hearing->legalCase || ! $hearing->legalCase->isOpen()) {
            return;
        }

        $notification = new HearingReminderNotification($hearing);

        // A switched-off account reads nothing; the client still needs to know.
        if ($hearing->lawyer?->is_active) {
            $hearing->lawyer->notify($notification);
        }

        $client = $hearing->legalCase->client;
        if ($client && $client->portal_active) {
            $client->notify($notification);
        }

        $hearing->forceFill(['reminder_sent_at' => now()])->save();
    }
}
