<?php

namespace App\Listeners\Cases;

use App\Events\Cases\CaseClosed;
use App\Notifications\CaseClosedNotification;
use Illuminate\Contracts\Queue\ShouldQueue;

class NotifyClientOnCaseClosure implements ShouldQueue
{
    public function handle(CaseClosed $event): void
    {
        $client = $event->case->client;

        $client?->notify(new CaseClosedNotification($event->case));
    }
}
