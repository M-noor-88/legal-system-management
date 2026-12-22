<?php

namespace App\Listeners\Advisory;

use App\Events\Advisory\LegalRequestAssigned;
use App\Notifications\LegalRequestAssignedNotification;
use Illuminate\Contracts\Queue\ShouldQueue;

class NotifyAssigneeOnRequestAssignment implements ShouldQueue
{
    public function handle(LegalRequestAssigned $event): void
    {
        $event->assignee->notify(new LegalRequestAssignedNotification($event->request));
    }
}
