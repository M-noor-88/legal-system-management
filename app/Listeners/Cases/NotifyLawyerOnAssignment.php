<?php

namespace App\Listeners\Cases;

use App\Events\Cases\LawyerAssignedToCase;
use App\Notifications\CaseAssignedNotification;
use Illuminate\Contracts\Queue\ShouldQueue;

class NotifyLawyerOnAssignment implements ShouldQueue
{
    public function handle(LawyerAssignedToCase $event): void
    {
        $event->lawyer->notify(new CaseAssignedNotification($event->case));
    }
}
