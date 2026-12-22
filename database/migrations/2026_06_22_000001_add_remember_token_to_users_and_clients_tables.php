<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Adds the nullable VARCHAR(100) "remember_token" column that Laravel's
     * SessionGuard needs to support the "تذكرني / remember me" checkbox for
     * both the staff (web → users) and client-portal (client → clients) guards.
     * Without it, ticking the box throws on login.
     */
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table): void {
            $table->rememberToken();
        });

        Schema::table('clients', function (Blueprint $table): void {
            $table->rememberToken();
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table): void {
            $table->dropColumn('remember_token');
        });

        Schema::table('clients', function (Blueprint $table): void {
            $table->dropColumn('remember_token');
        });
    }
};
