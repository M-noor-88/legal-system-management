<?php

namespace App\Listeners\Finance;

use App\Events\Finance\PaymentReceived;
use App\Notifications\PaymentReceivedNotification;
use Illuminate\Contracts\Queue\ShouldQueue;

/**
 * Sprint 8 — Gap #3: when a receipt is registered, confirm it to the client in
 * the portal (and by email). Complements NotifyAccountantOnPayment, which keeps
 * the finance team informed on the same event.
 */
class NotifyClientOnPayment implements ShouldQueue
{
    public function handle(PaymentReceived $event): void
    {
        $client = $event->invoice->client;

        if ($client) {
            $client->notify(new PaymentReceivedNotification($event->receipt, $event->invoice));
        }
    }
}
