<?php

namespace App\Events\Finance;

use App\Models\Invoice;
use App\Models\Receipt;
use Illuminate\Contracts\Events\ShouldDispatchAfterCommit;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class PaymentReceived implements ShouldDispatchAfterCommit
{
    use Dispatchable, SerializesModels;

    public function __construct(
        public readonly Receipt $receipt,
        public readonly Invoice $invoice,
    ) {}
}
