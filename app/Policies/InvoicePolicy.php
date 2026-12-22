<?php

namespace App\Policies;

use App\Models\Invoice;
use App\Models\User;
use App\Policies\Concerns\ScopedAuthorization;

class InvoicePolicy
{
    use ScopedAuthorization;

    public function viewAny(User $user): bool
    {
        return $user->hasPermission('finance.invoices.viewAny');
    }

    public function view(User $user, Invoice $invoice): bool
    {
        // Finance staff: all. A lawyer: only an invoice tied to one of their cases.
        return $this->allow($user, 'finance.invoices.view', $invoice->contract?->case?->lawyer_id === $user->id);
    }

    public function create(User $user): bool
    {
        return $user->hasPermission('finance.invoices.create');
    }

    /** Registering a payment receipt against the invoice. */
    public function registerReceipt(User $user, Invoice $invoice): bool
    {
        return $user->hasPermission('finance.invoices.registerReceipt');
    }

    /**
     * Cancel (soft-delete) an invoice — never once a payment has been recorded
     * against it (that guard lives in InvoiceService::cancel, under a lock).
     */
    public function cancel(User $user, Invoice $invoice): bool
    {
        return $user->hasPermission('finance.invoices.cancel');
    }
}
