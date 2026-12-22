<?php

use App\Enums\ContractStatus;
use App\Enums\ContractType;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('fee_contracts', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('contract_number', 20)->unique();
            $table->foreignUuid('client_id')->constrained('clients');
            $table->foreignUuid('case_id')->nullable()->constrained('legal_cases')->nullOnDelete();
            $table->string('type')->default(ContractType::Fixed->value);
            $table->decimal('amount', 12, 2);
            $table->boolean('tax_inclusive')->default(false);
            $table->smallInteger('installments_count')->default(1);
            $table->string('status')->default(ContractStatus::PendingApproval->value);
            $table->text('terms')->nullable();
            $table->timestamp('client_approved_at')->nullable();
            $table->timestamps();

            $table->index('client_id');
            $table->index('case_id');
            $table->index('status');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('fee_contracts');
    }
};
