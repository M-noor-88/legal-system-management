<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Named representatives inside a client company — «ممثلو الشركة».
 *
 * REFERENCE DATA, NOT AN IDENTITY (D-11). The company signs in with ONE portal
 * account (the `clients` row); a contact has no password and no guard. It only
 * answers "who inside the company asked for this", so `email` carries no unique
 * index and no login meaning. If per-representative accounts are ever needed,
 * this table is the natural place to promote — the columns already fit.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('client_contacts', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('client_id')->constrained('clients')->cascadeOnDelete();
            $table->string('name', 150);
            $table->string('position', 150)->nullable();
            $table->string('phone', 20)->nullable();
            $table->string('email', 150)->nullable();
            $table->boolean('is_primary')->default(false);
            $table->timestamps();

            $table->index('client_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('client_contacts');
    }
};
