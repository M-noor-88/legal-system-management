<?php

use App\Enums\ClientAttendance;
use App\Enums\HearingResult;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('hearing_minutes', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('hearing_id')->unique()->constrained('hearings')->cascadeOnDelete();
            $table->string('result')->default(HearingResult::Heard->value);
            $table->string('client_attendance')->nullable();
            $table->text('proceedings');
            $table->text('court_decision')->nullable();
            $table->text('next_action')->nullable();
            $table->timestamp('next_hearing_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('hearing_minutes');
    }
};
