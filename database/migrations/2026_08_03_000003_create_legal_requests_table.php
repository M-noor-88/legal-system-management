<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * The legal request — the core entity of the corporate advisory unit.
 *
 * A request is WORK (days or weeks, then closed); it is deliberately not the
 * same thing as an advisory contract, which is a RECORD that outlives it
 * (D-08). `advisory_contract_id` therefore arrives in S6, with that table.
 *
 * Two column choices worth stating outright:
 *
 *  - Defaults are written as string LITERALS, not `Enum::Case->value`, even
 *    though the older migrations in this repo do the latter. A migration is a
 *    historical fact; binding it to today's code is how app/Enums/TaskReminder
 *    ended up undeletable. Same doctrine as the S0 install migrations.
 *
 *  - `requesting_department` is free text on purpose, against the CLAUDE.md
 *    rule for finite value sets. Departments differ per client company, so a
 *    lookup group would be ONE office-wide list applied to every client — the
 *    wrong shape of data, not merely an inconvenient constraint.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('legal_requests', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('request_number', 20)->unique();   // D-06 — last line of defence
            $table->foreignUuid('client_id')->constrained('clients');
            $table->foreignUuid('contact_id')->nullable()->constrained('client_contacts')->nullOnDelete();
            $table->string('type');                           // lookups.legal_request_type
            $table->string('priority')->default('medium');    // lookups.task_priority
            $table->string('status')->default('new');         // LegalRequestStatus
            $table->string('source')->default('staff');       // LegalRequestSource
            $table->string('subject', 300);
            $table->text('description')->nullable();
            $table->string('requesting_department', 150)->nullable();
            $table->foreignUuid('assigned_to')->nullable()->constrained('users');
            $table->foreignUuid('requested_by')->nullable()->constrained('users');
            $table->date('due_date')->nullable();
            $table->smallInteger('expected_days')->nullable();
            // Decides whether `under_review` continues to `pending_client` or
            // goes straight to `completed` (D-05).
            $table->boolean('requires_client_approval')->default(false);
            $table->foreignUuid('approved_by')->nullable()->constrained('users');
            $table->timestamp('approved_at')->nullable();
            $table->text('rejection_reason')->nullable();
            // ONE column serves both meanings (D-07): with status=converted this
            // case was born from the request; otherwise it is advisory work in
            // the context of an existing case. There is deliberately no mirror
            // column on legal_cases — two columns pointing at each other can
            // disagree.
            $table->foreignUuid('case_id')->nullable()->constrained('legal_cases')->nullOnDelete();
            $table->timestamps();

            $table->index(['client_id', 'status']);    // the company's requests tab (S4)
            $table->index(['assigned_to', 'status']);  // scope 'own' + the adviser's board
            $table->index(['status', 'due_date']);     // overdue
            $table->index('case_id');                  // S7
        });

        // The "unassigned inbox" (D-04). A PARTIAL index holds only the rows
        // matching its predicate, so it stays a few dozen entries even when the
        // table reaches 100,000 requests — and it also serves the ORDER BY.
        DB::statement(
            'CREATE INDEX legal_requests_unassigned_idx ON legal_requests (created_at) WHERE assigned_to IS NULL'
        );
    }

    public function down(): void
    {
        // Dropping the table drops the partial index with it.
        Schema::dropIfExists('legal_requests');
    }
};
