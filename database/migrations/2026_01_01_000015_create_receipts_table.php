<?php

use App\Enums\PaymentMethod;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('receipts', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('receipt_number', 25)->unique();
            $table->foreignUuid('invoice_id')->constrained('invoices');
            $table->foreignUuid('client_id')->constrained('clients');
            $table->foreignUuid('created_by')->constrained('users');
            $table->decimal('amount_collected', 12, 2);
            $table->string('payment_method')->default(PaymentMethod::BankTransfer->value);
            $table->date('paid_at');
            $table->string('reference_number', 100)->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->index('invoice_id');
            $table->index('client_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('receipts');
    }
};
