<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * The client company's own contract — a RECORD, not work (D-08).
 *
 * A legal request lives for days and closes; this row outlives it by years and
 * may collect several reviews over that time. That asymmetry is the whole reason
 * the two are separate tables: one state machine describing the same activity
 * twice is guaranteed to contradict itself within weeks of go-live.
 *
 * Not to be confused with `fee_contracts`, which is the FIRM's own engagement
 * contract with its client — same word, unrelated entity (D-16).
 *
 * Defaults are string LITERALS, not `Enum::Case->value`: a migration is a
 * historical fact, and binding it to today's code is how app/Enums/TaskReminder
 * ended up undeletable.
 *
 * ⭐ TWO reminder stamps, not one. `renewal_date` naturally falls before
 * `end_date`, so a single `reminder_sent_at` would be consumed by the renewal
 * notice and the expiry notice would then never fire — the contract would lapse
 * in silence. They are independent events prompting different actions
 * («negotiate the renewal» vs «it is about to lapse»), so each carries its own
 * idempotency stamp. AdvisoryContractService clears the matching one whenever
 * its date moves, otherwise pushing a renewal out by a year would permanently
 * mute it.
 *
 * The file columns hold ONE current copy of the contract, on the private
 * `secure` disk (S1). The office's marked-up drafts do not belong here — they
 * are request attachments, where `is_internal` governs them (D-10/S5). The form
 * label says so out loud: «نسخة العقد — تراها الشركة».
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('advisory_contracts', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('contract_number', 20)->unique();   // D-06 — last line of defence
            $table->foreignUuid('client_id')->constrained('clients')->cascadeOnDelete();
            $table->string('title', 300);
            // NULLABLE, unlike legal_requests.type. A contract record can be born
            // before anyone knows its type: D-08's portal path has the company
            // supply only a title, a counterparty and a file, and the office fills
            // in «النوع والتواريخ والتجديد» during the review. The backfill below
            // is in the same position. The office form still requires it — the
            // nullability is about the moment of creation, not about the field
            // being optional forever.
            $table->string('type')->nullable();                // lookups.advisory_contract_type
            // Free text on purpose, same reasoning as legal_requests.requesting_department:
            // the other party to a client's contract is an open set of real-world
            // companies, not a finite list the office could ever curate.
            $table->string('counterparty', 200)->nullable();
            $table->string('stage')->default('draft');         // AdvisoryContractStage
            $table->date('start_date')->nullable();
            $table->date('end_date')->nullable();
            $table->date('renewal_date')->nullable();
            // 30, not 1: renewing a contract takes negotiation, so the warning
            // has to arrive with time to act on it. Validated 0..180, unlike the
            // 0..30 used for hearings and tasks.
            $table->smallInteger('reminder_days')->default(30);
            $table->timestamp('renewal_reminder_sent_at')->nullable();
            $table->timestamp('expiry_reminder_sent_at')->nullable();
            $table->string('file_path', 500)->nullable();
            $table->string('file_name', 255)->nullable();
            $table->unsignedBigInteger('file_size')->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->index(['client_id', 'stage']);   // the company file's contracts tab
            $table->index('end_date');               // expiry sweep + "expiring soon"
            $table->index('renewal_date');           // renewal reminder
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('advisory_contracts');
    }
};
