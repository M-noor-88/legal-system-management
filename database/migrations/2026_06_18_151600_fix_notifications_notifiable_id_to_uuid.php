<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // All prior notifications were uninsertable (bigint type rejected UUIDs),
        // so truncating loses nothing meaningful.
        DB::table('notifications')->truncate();

        Schema::table('notifications', function (Blueprint $table) {
            $table->dropIndex(['notifiable_type', 'notifiable_id', 'read_at']);
        });

        DB::statement('ALTER TABLE notifications ALTER COLUMN notifiable_id TYPE VARCHAR(36)');

        Schema::table('notifications', function (Blueprint $table) {
            $table->index(['notifiable_type', 'notifiable_id', 'read_at']);
        });
    }

    public function down(): void
    {
        DB::table('notifications')->truncate();

        Schema::table('notifications', function (Blueprint $table) {
            $table->dropIndex(['notifiable_type', 'notifiable_id', 'read_at']);
        });

        DB::statement('ALTER TABLE notifications ALTER COLUMN notifiable_id TYPE BIGINT USING notifiable_id::BIGINT');

        Schema::table('notifications', function (Blueprint $table) {
            $table->index(['notifiable_type', 'notifiable_id', 'read_at']);
        });
    }
};
