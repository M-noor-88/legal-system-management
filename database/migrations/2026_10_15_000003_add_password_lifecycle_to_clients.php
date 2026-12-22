<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * PLT-01 — the client's half of the password lifecycle.
 *
 *  · `clients.must_change_password` — a portal password the office typed is
 *    replaced at the client's first sign-in, as a staff one already is.
 *    Existing clients start at false: nobody is locked out by a deploy.
 *
 *  · `client_password_reset_tokens` — the client broker's own table. Both
 *    brokers used to write to `password_reset_tokens`, whose key is the
 *    e-mail alone, so a staff member and a client sharing an address
 *    overwrote each other's reset link.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('clients', function (Blueprint $table) {
            $table->boolean('must_change_password')->default(false)->after('password');
        });

        Schema::create('client_password_reset_tokens', function (Blueprint $table) {
            $table->string('email')->primary();
            $table->string('token');
            $table->timestamp('created_at')->nullable();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('client_password_reset_tokens');

        Schema::table('clients', function (Blueprint $table) {
            $table->dropColumn('must_change_password');
        });
    }
};
