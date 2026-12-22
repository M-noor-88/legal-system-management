<?php

namespace App\Jobs;

use App\Enums\LegalRequestStatus;
use App\Models\LegalRequest;
use App\Models\User;
use App\Notifications\UnassignedRequestEscalatedNotification;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Notification;

/**
 * Chases the holders of `advisory.requests.assign` about a request nobody owns.
 *
 * Same guard order as SendObligationReminderJob — re-fetch, idempotency,
 * liveness, recipients, notify, stamp last — and for the same reason: the
 * sweep and the job run at different moments, so every fact the sweep matched on
 * has to be re-checked here. The commonest case is the good one: somebody
 * assigned the request in between, and this quietly does nothing.
 */
class EscalateUnassignedRequestJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries   = 3;
    public int $backoff = 60;

    public function __construct(public readonly LegalRequest $request) {}

    public function handle(): void
    {
        $request = LegalRequest::with('client')->find($this->request->getKey());

        if (! $request) {
            return;
        }

        // Idempotency — one escalation per request, ever. D-04 wants a second
        // reminder, not a daily one: a message that repeats every morning is
        // filtered within a week, and then the layer stops working entirely.
        if ($request->escalated_at !== null) {
            return;
        }

        // Somebody picked it up between the sweep and this job — the exact
        // outcome the escalation exists to produce.
        if ($request->assigned_to !== null) {
            return;
        }

        // Withdrawn by the company while it waited. Chasing an assignment for a
        // cancelled request is noise.
        if ($request->status !== LegalRequestStatus::New) {
            return;
        }

        $recipients = User::withPermission('advisory.requests.assign', includeSuper: true)->get();

        if ($recipients->isEmpty()) {
            // Leave the stamp unset so tomorrow tries again. Stamping now would
            // burn the request's one escalation on an audience of nobody —
            // which is a live risk here, since a firm can genuinely have no
            // active holder of `assign` for a stretch.
            return;
        }

        Notification::send($recipients, new UnassignedRequestEscalatedNotification($request));

        // Stamp last, and through forceFill: `escalated_at` is out of $fillable
        // precisely so nothing but this line can set it.
        $request->forceFill(['escalated_at' => now()])->save();
    }
}
