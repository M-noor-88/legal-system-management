<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Files attached to a legal request — a standalone table, deliberately NOT the
 * `documents` table (D-10).
 *
 * Making `documents.case_id` nullable looks like a one-column change and breaks
 * five places at once, two of them silently: Document::scopeVisibleTo filters
 * through whereHas('case'), DocumentController::download authorises against
 * $document->case, and DocumentPolicy has no view() method at all. A request
 * attachment would upload fine and then be invisible to everyone.
 *
 * Shape follows `payment_proofs`, the newest attachment table in the system:
 * an explicit client_id for the client-authored case, rather than documents'
 * ambiguous "uploaded_by IS NULL means the client did it".
 *
 * `is_internal` defaults to TRUE, which inverts D-10's draft. The precedent that
 * governs is documents.is_shared_with_client, which starts false — private — and
 * is published by an explicit toggleShare(). Following D-10 literally would have
 * made request attachments MORE exposed than case documents while holding more
 * sensitive material (contracts under review). The failure mode we choose is
 * "the company did not see a file", never "the company saw an internal draft".
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('request_attachments', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('legal_request_id')->constrained('legal_requests')->cascadeOnDelete();
            // Exactly one of these two is set. Kept as separate typed FKs rather
            // than a morph: there are only two possible authors and both need a
            // real foreign key.
            $table->foreignUuid('uploaded_by_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignUuid('uploaded_by_client_id')->nullable()->constrained('clients')->nullOnDelete();
            $table->string('name', 255);
            // Relative path on the `secure` disk (S1/D-09). It never crosses the
            // wire — the controllers ship a shaped payload instead.
            $table->string('file_path', 500);
            $table->string('file_type', 20)->nullable();
            $table->unsignedBigInteger('file_size')->default(0);
            $table->boolean('is_internal')->default(true);
            $table->timestamps();

            $table->index(['legal_request_id', 'is_internal']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('request_attachments');
    }
};
