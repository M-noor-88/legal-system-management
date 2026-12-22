<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Links a task to the advisory request it serves (D-14).
 *
 * `case_id` and `legal_request_id` are INDEPENDENT, not mutually exclusive:
 * a task on a case that was converted from a request legitimately carries both,
 * and an administrative task carries neither. All four combinations are valid,
 * so there is no CHECK constraint here.
 *
 * `nullOnDelete` matches `case_id`: deleting the request must not take the work
 * log with it — the task becomes a plain internal task.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('tasks', function (Blueprint $table) {
            $table->foreignUuid('legal_request_id')->nullable()
                ->constrained('legal_requests')->nullOnDelete();

            $table->index('legal_request_id');
        });
    }

    public function down(): void
    {
        Schema::table('tasks', function (Blueprint $table) {
            $table->dropConstrainedForeignId('legal_request_id');
        });
    }
};
