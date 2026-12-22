<?php

namespace App\Policies;

use App\Models\Receipt;
use App\Models\User;

/**
 * A receipt is read under the rule of the invoice it settles — one rule, so
 * the two screens can never disagree about who sees a payment.
 */
class ReceiptPolicy
{
    public function __construct(private InvoicePolicy $invoices) {}

    public function viewAny(User $user): bool
    {
        return $this->invoices->viewAny($user);
    }

    public function view(User $user, Receipt $receipt): bool
    {
        // withTrashed: an invoice carrying a receipt cannot be cancelled, but a
        // row that predates that guard must still be readable by its auditors.
        $invoice = $receipt->invoice()->withTrashed()->first();

        return $invoice !== null && $this->invoices->view($user, $invoice);
    }

    /** Registering a receipt is gated by the invoice permission of the same name. */
    public function create(User $user): bool
    {
        return $user->hasPermission('finance.invoices.registerReceipt');
    }
}
