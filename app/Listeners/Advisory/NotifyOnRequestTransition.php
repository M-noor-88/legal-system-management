<?php

namespace App\Listeners\Advisory;

use App\Enums\LegalRequestStatus;
use App\Events\Advisory\LegalRequestTransitioned;
use App\Models\Client;
use App\Models\User;
use App\Notifications\LegalRequestCancelledNotification;
use App\Notifications\LegalRequestClientApprovalNotification;
use App\Notifications\LegalRequestCompletedNotification;
use App\Notifications\LegalRequestConvertedNotification;
use App\Notifications\LegalRequestReturnedNotification;
use App\Notifications\LegalRequestReviewRequestedNotification;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Support\Facades\Notification;

/**
 * The whole advisory notification map in one file.
 *
 * One listener rather than one per target status: the recipients differ but the
 * trigger does not, and a reader asking "who hears about an approval?" should be
 * able to answer it without opening five classes. S7's `converted` adds an arm.
 */
class NotifyOnRequestTransition implements ShouldQueue
{
    public function handle(LegalRequestTransitioned $event): void
    {
        $request  = $event->request;
        $byClient = $event->actor instanceof Client;

        match (true) {
            // Internal sign-off is pending: tell whoever can give it.
            $event->to === LegalRequestStatus::UnderReview => Notification::send(
                User::withPermission('advisory.requests.approve', includeSuper: true)->get(),
                new LegalRequestReviewRequestedNotification($request),
            ),

            // Only the company can end this wait, so only the company is told.
            $event->to === LegalRequestStatus::PendingClient => $request->client?->notify(
                new LegalRequestClientApprovalNotification($request),
            ),

            // Rework. The adviser is the one who has to act; nobody else needs a
            // notification saying somebody else's work came back.
            $this->isRejection($event->from, $event->to) => $request->assignee?->notify(
                new LegalRequestReturnedNotification($request, $event->reason, $byClient),
            ),

            $event->to === LegalRequestStatus::Completed => $this->announceCompletion($event, $byClient),

            $event->to === LegalRequestStatus::Converted => $this->announceConversion($event),

            $event->to === LegalRequestStatus::Cancelled => $this->announceCancellation($event, $byClient),

            default => null,
        };
    }

    /**
     * Cancellation used to tell nobody: the company's question silently stopped
     * being worked on, and an adviser found out by opening a dead request.
     *
     * The company hears when the OFFICE cancelled (when it withdrew the request
     * itself, it already knows). The assignee hears when somebody ELSE cancelled
     * — a portal withdrawal is only possible while unassigned, so in practice
     * this is a colleague cancelling their request.
     */
    private function announceCancellation(LegalRequestTransitioned $event, bool $byClient): void
    {
        $request = $event->request;
        $actorId = $event->actor instanceof User ? $event->actor->id : null;

        if ($request->assignee !== null && $request->assignee->id !== $actorId) {
            $request->assignee->notify(new LegalRequestCancelledNotification($request, $byClient));
        }

        if (! $byClient) {
            $request->client?->notify(new LegalRequestCancelledNotification($request, false));
        }
    }

    /**
     * Completion is the one event with an audience on both sides: the adviser and
     * the registrar because their work is closed, and the company because the
     * answer they asked for is ready — unless the company is the one who just
     * approved it, in which case telling them would be telling them their own news.
     */
    private function announceCompletion(LegalRequestTransitioned $event, bool $byClient): void
    {
        $request = $event->request;

        $staff = collect([$request->assignee, $request->requester])
            ->filter()
            // A secretary who registered a request and was then assigned it
            // would otherwise be notified twice for one event.
            ->unique('id');

        Notification::send($staff, new LegalRequestCompletedNotification($request, $byClient));

        if (! $byClient) {
            $request->client?->notify(new LegalRequestCompletedNotification($request, false));
        }
    }

    /**
     * Conversion has three candidate audiences and only two of them belong here.
     *
     * The new case's lawyer hears it through LawyerAssignedToCase — the case
     * module's own contract, fired by convertToCase() after the commit — so
     * sending them this as well would be two notifications for one event. The
     * person who pressed the button knows. What remains is the adviser and the
     * registrar who were carrying the request, and the company, whose question
     * has just moved to a different file.
     */
    private function announceConversion(LegalRequestTransitioned $event): void
    {
        $request      = $event->request;
        $actorId      = $event->actor instanceof User ? $event->actor->id : null;
        $caseLawyerId = $request->case?->lawyer_id;

        $staff = collect([$request->assignee, $request->requester])
            ->filter()
            ->unique('id')
            ->reject(fn (User $u) => $u->id === $actorId || $u->id === $caseLawyerId);

        Notification::send($staff, new LegalRequestConvertedNotification($request));

        $request->client?->notify(new LegalRequestConvertedNotification($request));
    }

    private function isRejection(LegalRequestStatus $from, LegalRequestStatus $to): bool
    {
        return $to === LegalRequestStatus::InProgress
            && \in_array($from, [LegalRequestStatus::UnderReview, LegalRequestStatus::PendingClient], true);
    }
}
