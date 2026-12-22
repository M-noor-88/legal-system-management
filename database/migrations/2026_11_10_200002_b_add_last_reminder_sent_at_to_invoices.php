<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * When the client was last reminded of an overdue invoice. Without it the
 * nightly reminder job notified the same client about the same invoice every
 * single day, forever (SendInvoiceReminderJob::INTERVAL_DAYS paces it now).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('invoices', function (Blueprint $table) {
            $table->timestamp('last_reminder_sent_at')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('invoices', function (Blueprint $table) {
            $table->dropColumn('last_reminder_sent_at');
        });
    }
};
