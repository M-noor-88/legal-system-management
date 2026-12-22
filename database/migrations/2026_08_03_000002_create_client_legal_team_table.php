<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * The standing legal team assigned to a client company — the same shape as
 * `case_team`, one level up: a case team is per-case, this is per-company.
 *
 * It is what «own» means for the company-scoped advisory permissions
 * (advisory.companies.view / advisory.contracts.view): a lawyer sees the
 * companies whose team they belong to. User::legalTeamClientIds() reads it once
 * per request, which is what the standalone index on `user_id` serves — the
 * composite unique below only covers lookups that lead with `client_id`.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('client_legal_team', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('client_id')->constrained('clients')->cascadeOnDelete();
            $table->foreignUuid('user_id')->constrained('users');
            $table->string('role_in_team', 100)->nullable();
            $table->timestamps();

            $table->unique(['client_id', 'user_id']);
            $table->index('user_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('client_legal_team');
    }
};
