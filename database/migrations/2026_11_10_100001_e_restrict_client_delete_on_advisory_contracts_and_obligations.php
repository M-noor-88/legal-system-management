<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * `advisory_contracts.client_id` and `obligations.client_id` were created with
 * ON DELETE CASCADE, while every other client-owned record that carries history
 * (cases, fee contracts, invoices, receipts, legal requests) refuses the delete.
 * A client row deleted by hand would therefore take its whole contract archive
 * and every tracked deadline with it, silently, while its requests blocked the
 * same delete a statement later — two answers to one question.
 *
 * Both now RESTRICT. Contacts and legal-team rows keep CASCADE on purpose: they
 * are reference data about the company, not records with a history of their own.
 *
 * Drop and re-add by the constraint names the original migrations produced
 * (Laravel's `{table}_{column}_foreign`); plain ALTER TABLE, PostgreSQL 15-safe.
 */
return new class extends Migration
{
    private const TABLES = ['advisory_contracts', 'obligations'];

    public function up(): void
    {
        foreach (self::TABLES as $table) {
            Schema::table($table, function (Blueprint $t) {
                $t->dropForeign(['client_id']);
            });

            Schema::table($table, function (Blueprint $t) {
                $t->foreign('client_id')->references('id')->on('clients')->restrictOnDelete();
            });
        }
    }

    public function down(): void
    {
        foreach (self::TABLES as $table) {
            Schema::table($table, function (Blueprint $t) {
                $t->dropForeign(['client_id']);
            });

            Schema::table($table, function (Blueprint $t) {
                $t->foreign('client_id')->references('id')->on('clients')->cascadeOnDelete();
            });
        }
    }
};
