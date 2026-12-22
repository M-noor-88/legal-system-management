<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Sprint 8 — Gap #4: the client may reject a contract from the portal and
 * supply a reason. We persist that note so the accountant can re-negotiate.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('fee_contracts', function (Blueprint $table) {
            $table->text('rejection_reason')->nullable()->after('client_approved_at');
        });
    }

    public function down(): void
    {
        Schema::table('fee_contracts', function (Blueprint $table) {
            $table->dropColumn('rejection_reason');
        });
    }
};
