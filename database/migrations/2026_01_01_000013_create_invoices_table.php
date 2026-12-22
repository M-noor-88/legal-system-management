<?php

use App\Enums\InvoiceStatus;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('invoices', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('invoice_number', 25)->unique();
            $table->foreignUuid('client_id')->constrained('clients');
            $table->foreignUuid('contract_id')->nullable()->constrained('fee_contracts')->nullOnDelete();
            $table->foreignUuid('installment_id')->nullable()->constrained('contract_installments')->nullOnDelete();
            $table->date('issued_at');
            $table->date('due_at');
            $table->decimal('subtotal', 12, 2);
            $table->decimal('tax_amount', 12, 2);
            $table->decimal('total', 12, 2);
            $table->string('status')->default(InvoiceStatus::Draft->value);
            $table->text('notes')->nullable();
            $table->softDeletes();
            $table->timestamps();

            $table->index('client_id');
            $table->index('contract_id');
            $table->index('status');
            $table->index('due_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('invoices');
    }
};
