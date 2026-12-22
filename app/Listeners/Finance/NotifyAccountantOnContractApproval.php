<?php

namespace App\Listeners\Finance;

use App\Events\Finance\ContractApproved;
use App\Models\User;
use App\Notifications\ContractApprovedNotification;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Support\Facades\Notification;

class NotifyAccountantOnContractApproval implements ShouldQueue
{
    public function handle(ContractApproved $event): void
    {
        $recipients = User::financeStaff()->get();

        Notification::send($recipients, new ContractApprovedNotification($event->contract));
    }
}
