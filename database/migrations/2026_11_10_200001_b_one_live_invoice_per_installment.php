<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * One installment, at most one LIVE invoice (finance audit, HIGH).
 *
 * InvoiceService::issue() locks the installment and re-checks it is pending;
 * this index is the second guard — the one a race, a seeder or a future
 * second write path cannot get past. A cancelled invoice is soft-deleted, so
 * it leaves the index and the installment can be billed again.
 */
return new class extends Migration
{
    public function up(): void
    {
        DB::statement(
            'CREATE UNIQUE INDEX invoices_one_live_per_installment_idx
             ON invoices (installment_id)
             WHERE installment_id IS NOT NULL AND deleted_at IS NULL'
        );
    }

    public function down(): void
    {
        DB::statement('DROP INDEX IF EXISTS invoices_one_live_per_installment_idx');
    }
};
