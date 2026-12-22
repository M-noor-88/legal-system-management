<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Who approved a fee contract, and through which door.
 *
 * `client_approved_at` used to be stamped by BOTH the portal and the office's
 * «اعتماد» button, so the record could not tell "the client agreed" from "the
 * office recorded an agreement on the client's behalf". Now:
 *
 *   approved_via = 'portal' → client_approved_at is the client's own click
 *   approved_via = 'office' → approved_by is the staff member; client_approved_at stays null
 *
 * Existing approved rows are back-filled as 'portal' only when nothing better is
 * known — their origin was never recorded, and the label they showed was the
 * client's.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('fee_contracts', function (Blueprint $table) {
            $table->foreignUuid('approved_by')->nullable()->after('client_approved_at')
                ->constrained('users')->nullOnDelete();
            $table->string('approved_via', 10)->nullable()->after('approved_by');
            $table->timestamp('approved_at')->nullable()->after('approved_via');
        });

        DB::table('fee_contracts')
            ->whereNotNull('client_approved_at')
            ->update(['approved_via' => 'portal', 'approved_at' => DB::raw('client_approved_at')]);
    }

    public function down(): void
    {
        Schema::table('fee_contracts', function (Blueprint $table) {
            $table->dropConstrainedForeignId('approved_by');
            $table->dropColumn(['approved_via', 'approved_at']);
        });
    }
};
