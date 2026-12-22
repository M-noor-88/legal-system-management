<?php

use App\Enums\CaseStatus;
use App\Enums\CaseType;
use App\Enums\ClientRole;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('legal_cases', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('case_number', 20)->unique();
            $table->foreignUuid('client_id')->constrained('clients');
            $table->foreignUuid('lawyer_id')->constrained('users');
            $table->unsignedSmallInteger('court_id');
            $table->foreign('court_id')->references('id')->on('courts');
            $table->string('court_division', 100)->nullable();
            $table->string('subject', 300);
            $table->string('type')->default(CaseType::Commercial->value);
            $table->string('client_role')->default(ClientRole::Plaintiff->value);
            $table->string('najiz_case_number', 50)->nullable();
            $table->string('najiz_url', 500)->nullable();
            $table->text('description')->nullable();
            $table->string('status')->default(CaseStatus::New->value);
            $table->string('outcome')->nullable();
            $table->date('filed_at')->nullable();
            $table->date('closed_at')->nullable();
            $table->timestamps();

            $table->index('client_id');
            $table->index('lawyer_id');
            $table->index('status');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('legal_cases');
    }
};
