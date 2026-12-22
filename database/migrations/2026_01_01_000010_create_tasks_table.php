<?php

use App\Enums\TaskPriority;
use App\Enums\TaskStatus;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('tasks', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('title', 255);
            $table->foreignUuid('case_id')->nullable()->constrained('legal_cases')->nullOnDelete();
            $table->foreignUuid('assigned_to')->constrained('users');
            $table->foreignUuid('created_by')->constrained('users');
            $table->string('priority')->default(TaskPriority::Medium->value);
            $table->string('status')->default(TaskStatus::New->value);
            $table->date('due_date');
            $table->smallInteger('reminder_days')->default(1);
            $table->text('description')->nullable();
            $table->timestamps();

            $table->index(['assigned_to', 'status']);
            $table->index('due_date');
            $table->index('case_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('tasks');
    }
};
