<?php

declare(strict_types=1);

namespace App\Domain\Finance\Queries;

use App\Enums\InvoiceStatus;
use App\Models\Invoice;
use App\Models\Receipt;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;

/**
 * The one definition of «غير المحصّل» and of who may see it.
 *
 * Extracted from DashboardService so the clients directory, the client file and
 * the dashboard can never disagree about what a client owes: every figure is a
 * `fromSub()` over this query, never a second hand-written copy of its SQL.
 */
final class UnpaidInvoices
{
    /** The statuses an invoice can still be owed in. */
    public const STATUSES = [InvoiceStatus::Sent, InvoiceStatus::PartiallyPaid, InvoiceStatus::Overdue];

    /**
     * Every live invoice with what is still owed on it — `total` minus the
     * receipts registered against it. Soft-deleted (cancelled) invoices drop out
     * through the model's global scope, which `fromSub()` compiles in.
     *
     * «Overdue» is never read from `status`: it is `remaining > 0` with a
     * `due_at` before today, so it stays true between runs of the nightly sweep.
     */
    public static function query(): Builder
    {
        $paid = Receipt::query()->toBase()
            ->selectRaw('invoice_id, SUM(amount_collected) AS paid')
            ->groupBy('invoice_id');

        return Invoice::query()
            ->whereIn('invoices.status', array_map(fn (InvoiceStatus $s) => $s->value, self::STATUSES))
            ->leftJoinSub($paid, 'paid', 'paid.invoice_id', '=', 'invoices.id')
            ->select([
                'invoices.id', 'invoices.client_id', 'invoices.contract_id', 'invoices.installment_id',
                'invoices.invoice_number', 'invoices.issued_at', 'invoices.due_at', 'invoices.status',
                'invoices.total',
            ])
            ->selectRaw('invoices.total - COALESCE(paid.paid, 0) AS remaining');
    }

    /**
     * May this user see office-wide money? Finance has no `own` list scope on
     * the server, so the figures show only to a holder of the list permission at
     * scope `all` — the same rule the dashboard applies to its finance card.
     */
    public static function visibleTo(User $user): bool
    {
        return $user->hasPermission('finance.invoices.viewAny')
            && $user->permissionScope('finance.invoices.view') === 'all';
    }
}
