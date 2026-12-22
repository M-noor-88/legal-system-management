<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('documents', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('case_id')->constrained('legal_cases')->cascadeOnDelete();
            $table->foreignUuid('uploaded_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('name', 255);
            $table->string('file_path', 500);
            $table->string('file_type', 20)->nullable();
            $table->integer('file_size')->nullable();
            $table->boolean('is_client_upload')->default(false);
            $table->boolean('is_shared_with_client')->default(false);
            $table->timestamps();

            $table->index('case_id');
            $table->index(['case_id', 'is_shared_with_client']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('documents');
    }
};
