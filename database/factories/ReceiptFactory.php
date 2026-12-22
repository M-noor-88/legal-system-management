<?php

namespace Database\Factories;

use App\Domain\Cases\Services\NumberGenerator;
use App\Enums\PaymentMethod;
use App\Models\Client;
use App\Models\Invoice;
use App\Models\Receipt;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Receipt>
 */
class ReceiptFactory extends Factory
{
    protected $model = Receipt::class;

    public function definition(): array
    {
        return [
            'receipt_number'   => NumberGenerator::nextReceipt(),
            'invoice_id'       => Invoice::factory(),
            'client_id'        => Client::factory(),
            'created_by'       => User::factory(),
            'amount_collected' => 28750,
            'payment_method'   => PaymentMethod::BankTransfer->value,
            'paid_at'          => now()->toDateString(),
            'reference_number' => fake()->numerify('SA##########'),
            'notes'            => null,
        ];
    }

    public function forInvoice(Invoice $invoice): static
    {
        return $this->state([
            'invoice_id'       => $invoice->id,
            'client_id'        => $invoice->client_id,
            'amount_collected' => $invoice->total,
        ]);
    }
}
