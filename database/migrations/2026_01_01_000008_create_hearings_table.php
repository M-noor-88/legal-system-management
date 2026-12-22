<?php

use App\Enums\HearingStatus;
use App\Enums\HearingType;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('hearings', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('case_id')->constrained('legal_cases')->cascadeOnDelete();
            $table->foreignUuid('lawyer_id')->constrained('users');
            $table->unsignedSmallInteger('court_id');
            $table->foreign('court_id')->references('id')->on('courts');
            $table->string('court_division', 100)->nullable();
            $table->string('type')->default(HearingType::Pleading->value);
            $table->timestamp('scheduled_at');
            $table->string('status')->default(HearingStatus::Scheduled->value);
            $table->smallInteger('reminder_days')->default(1);
            $table->timestamp('reminder_sent_at')->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->index('case_id');
            $table->index('lawyer_id');
            $table->index('scheduled_at');
            $table->index('status');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('hearings');
    }
};
