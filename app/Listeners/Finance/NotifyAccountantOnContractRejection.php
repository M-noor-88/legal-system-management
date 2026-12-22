<?php

namespace App\Listeners\Finance;

use App\Events\Finance\ContractRejected;
use App\Models\User;
use App\Notifications\ContractRejectedNotification;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Support\Facades\Notification;

class NotifyAccountantOnContractRejection implements ShouldQueue
{
    public function handle(ContractRejected $event): void
    {
        $recipients = User::financeStaff()->get();

        Notification::send($recipients, new ContractRejectedNotification($event->contract));
    }
}
