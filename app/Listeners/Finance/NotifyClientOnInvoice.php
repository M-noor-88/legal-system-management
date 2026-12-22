<?php

namespace App\Listeners\Finance;

use App\Events\Finance\InvoiceIssued;
use App\Notifications\InvoiceIssuedNotification;
use Illuminate\Contracts\Queue\ShouldQueue;

class NotifyClientOnInvoice implements ShouldQueue
{
    public function handle(InvoiceIssued $event): void
    {
        $client = $event->invoice->client;

        $client?->notify(new InvoiceIssuedNotification($event->invoice));
    }
}
