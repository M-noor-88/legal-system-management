<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * A company's standing legal and regulatory deadlines (D-13) — licence
 * renewals, statutory replies, periodic meetings, filings.
 *
 * Why this is not just a `tasks` row: recurrence. Most of these come back every
 * quarter or every year, and closing one generates the next automatically
 * (ObligationService::complete). Strip recurrence out and the entity really is
 * ~85% a copy of `tasks` and does not earn its own table — recurrence is the
 * justification, not a garnish.
 *
 * Defaults are string literals, not `Enum::Case->value` — same doctrine as
 * create_legal_requests_table.
 *
 * `notes` and `responsible_user_id` are office-internal. The portal controller
 * never selects them (ق-6): the column is left out of the `select` list rather
 * than stripped after loading, so a later refactor returning the raw model
 * cannot leak what it never read.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('obligations', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('client_id')->constrained('clients')->cascadeOnDelete();
            // Nullable: an obligation may stand on its own (a licence the company
            // holds) or be generated from a contract's renewal_date (D-08 §5).
            $table->foreignUuid('advisory_contract_id')->nullable()
                ->constrained('advisory_contracts')->nullOnDelete();
            $table->foreignUuid('responsible_user_id')->nullable()
                ->constrained('users')->nullOnDelete();
            $table->string('title', 300);
            $table->string('type');                          // lookups.obligation_type
            $table->date('due_date');
            $table->string('status')->default('open');       // ObligationStatus
            $table->smallInteger('reminder_days')->default(7);
            $table->timestamp('reminder_sent_at')->nullable();
            $table->string('recurrence')->default('none');   // ObligationRecurrence
            // null means "forever" — safe, because a cycle is only ever generated
            // by a human closing the previous one, never by a loop.
            $table->date('recurrence_until')->nullable();
            $table->timestamp('completed_at')->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->index(['client_id', 'status']);            // the company file's tab
            $table->index(['responsible_user_id', 'status']);  // scope 'own'
            $table->index(['due_date', 'status']);             // overdue + the date tabs
            $table->index('advisory_contract_id');             // the contract page's panel
        });

        // The daily reminder scan (§2.7). A PARTIAL index holds only rows still
        // awaiting their reminder, so it stays a handful of entries however large
        // the table grows — and it serves the due_date ordering too.
        DB::statement(
            "CREATE INDEX obligations_due_reminder_idx ON obligations (due_date)"
            ." WHERE reminder_sent_at IS NULL AND status = 'open'"
        );
    }

    public function down(): void
    {
        // Dropping the table drops the partial index with it.
        Schema::dropIfExists('obligations');
    }
};
