<?php

namespace App\Listeners\Advisory;

use App\Events\Advisory\LegalRequestSubmitted;
use App\Models\User;
use App\Notifications\LegalRequestSubmittedNotification;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Support\Facades\Notification;

class NotifyAssignersOnUnassignedRequest implements ShouldQueue
{
    public function handle(LegalRequestSubmitted $event): void
    {
        // includeSuper: true — a deliberate departure from User::financeStaff(),
        // which excludes system_admin so the technical admin is not flooded with
        // operational finance traffic. D-04 names «مدير النظام» as one of the two
        // parties responsible for unassigned requests, and in a small firm
        // system_admin may be the ONLY role holding advisory.requests.assign —
        // excluding it would mean nobody is told at all. A request nobody picks
        // up is a dropped client request; over-notifying is the cheaper failure.
        $recipients = User::withPermission('advisory.requests.assign', includeSuper: true)->get();

        Notification::send($recipients, new LegalRequestSubmittedNotification($event->request));
    }
}
