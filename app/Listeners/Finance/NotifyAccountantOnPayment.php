<?php

namespace App\Listeners\Finance;

use App\Events\Finance\PaymentReceived;
use App\Models\User;
use App\Notifications\PaymentConfirmedNotification;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Support\Facades\Notification;

class NotifyAccountantOnPayment implements ShouldQueue
{
    public function handle(PaymentReceived $event): void
    {
        $recipients = User::financeStaff()->get();

        Notification::send($recipients, new PaymentConfirmedNotification($event->receipt, $event->invoice));
    }
}
