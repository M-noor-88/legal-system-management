<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * The stamp that makes the daily escalation sweep fire once (D-04, layer 3).
 *
 * Layers 1 and 2 have shipped: a push notification to every `advisory.requests.assign`
 * holder the moment an unowned request arrives, and a permanent "unassigned" filter
 * with a prominent counter. Both can still be missed — the notification scrolls out
 * of a busy bell, and nobody is obliged to open the filter. Layer 3 comes back after
 * a grace period and says it again.
 *
 * ⭐ No index. The existing partial index
 *     legal_requests_unassigned_idx ON (created_at) WHERE assigned_to IS NULL
 * already answers the sweep's predicate: it holds only the unowned rows — a few
 * dozen even at 100,000 requests — and orders them by age, which is the sweep's
 * ORDER BY too. `escalated_at IS NULL` then filters a handful of rows in memory.
 * A second index here would be decoration, and §2.7 of the plan forbids those.
 *
 * The column is deliberately absent from LegalRequest::$fillable: it is written
 * exactly once, by the job, through forceFill() — the same doctrine as
 * obligations.reminder_sent_at. Nothing should ever mass-assign a delivery stamp.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('legal_requests', function (Blueprint $table) {
            $table->timestamp('escalated_at')->nullable()->after('rejection_reason');
        });
    }

    public function down(): void
    {
        Schema::table('legal_requests', function (Blueprint $table) {
            $table->dropColumn('escalated_at');
        });
    }
};
