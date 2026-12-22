<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Generic master-data table. Each row is one selectable value of a "group"
 * (e.g. group=case_type, key=commercial, label=تجارية). Admins manage rows from
 * the UI; the `key` stays stable and matches the value stored on records, so no
 * data migration is ever needed when an enum becomes DB-backed.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('lookups', function (Blueprint $table) {
            $table->id();
            $table->string('group');                             // 'case_type' | 'hearing_type' | …
            $table->string('key');                               // 'commercial' — matches the stored column value
            $table->string('label');                             // 'تجارية' — editable
            $table->string('color', 32)->nullable();             // semantic tone token (see lib/lookups.ts)
            $table->unsignedSmallInteger('sort_order')->default(0);
            $table->boolean('is_active')->default(true);
            $table->boolean('is_system')->default(false);        // seeded-from-code rows can't be deleted
            $table->timestamps();

            $table->unique(['group', 'key']);
            $table->index(['group', 'is_active']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('lookups');
    }
};
