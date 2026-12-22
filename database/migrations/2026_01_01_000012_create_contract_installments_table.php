<?php

use App\Enums\InstallmentStatus;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('contract_installments', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('contract_id')->constrained('fee_contracts')->cascadeOnDelete();
            $table->smallInteger('installment_number');
            $table->decimal('amount_before_tax', 12, 2);
            $table->decimal('tax_amount', 12, 2);
            $table->decimal('total_amount', 12, 2);
            $table->string('due_condition', 200)->nullable();
            $table->date('due_date')->nullable();
            $table->string('status')->default(InstallmentStatus::Pending->value);
            $table->timestamps();

            $table->unique(['contract_id', 'installment_number']);
            $table->index('contract_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('contract_installments');
    }
};
