<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Client-managed notification channels. Clients pick how they are contacted
 * (email / WhatsApp / SMS) from their portal. `email_enabled` defaults to true
 * so existing clients keep receiving email exactly as before this change; the
 * database (in-portal bell) channel is always on and not stored here.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('clients', function (Blueprint $table) {
            $table->boolean('email_enabled')->default(true);
            $table->boolean('whatsapp_enabled')->default(false);
            $table->boolean('sms_enabled')->default(false);
        });
    }

    public function down(): void
    {
        Schema::table('clients', function (Blueprint $table) {
            $table->dropColumn(['email_enabled', 'whatsapp_enabled', 'sms_enabled']);
        });
    }
};
