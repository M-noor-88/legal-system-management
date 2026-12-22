<?php

use App\Enums\PartyRole;
use App\Enums\PartyType;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('case_parties', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('case_id')->constrained('legal_cases')->cascadeOnDelete();
            $table->string('name', 150);
            $table->string('role')->default(PartyRole::Defendant->value);
            $table->string('type')->default(PartyType::Individual->value);
            $table->string('phone', 10)->nullable();
            $table->string('lawyer_name', 150)->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->index('case_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('case_parties');
    }
};
