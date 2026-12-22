<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Truncate — no rows existed yet because every insert was failing
        DB::table('activity_log')->truncate();

        // Drop the indexes that reference the morph columns before altering them
        Schema::table('activity_log', function (Blueprint $table) {
            $table->dropIndex('subject');
            $table->dropIndex('causer');
        });

        DB::statement('ALTER TABLE activity_log ALTER COLUMN subject_id TYPE VARCHAR(36)');
        DB::statement('ALTER TABLE activity_log ALTER COLUMN causer_id  TYPE VARCHAR(36)');

        // Recreate the indexes
        Schema::table('activity_log', function (Blueprint $table) {
            $table->index(['subject_type', 'subject_id'], 'subject');
            $table->index(['causer_type',  'causer_id'],  'causer');
        });
    }

    public function down(): void
    {
        DB::table('activity_log')->truncate();

        Schema::table('activity_log', function (Blueprint $table) {
            $table->dropIndex('subject');
            $table->dropIndex('causer');
        });

        DB::statement('ALTER TABLE activity_log ALTER COLUMN subject_id TYPE BIGINT USING subject_id::BIGINT');
        DB::statement('ALTER TABLE activity_log ALTER COLUMN causer_id  TYPE BIGINT USING causer_id::BIGINT');

        Schema::table('activity_log', function (Blueprint $table) {
            $table->index(['subject_type', 'subject_id'], 'subject');
            $table->index(['causer_type',  'causer_id'],  'causer');
        });
    }
};
