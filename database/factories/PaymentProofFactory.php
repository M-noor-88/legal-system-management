<?php

namespace Database\Factories;

use App\Models\Client;
use App\Models\Invoice;
use App\Models\PaymentProof;
use Illuminate\Database\Eloquent\Factories\Factory;

class PaymentProofFactory extends Factory
{
    protected $model = PaymentProof::class;

    public function definition(): array
    {
        return [
            'invoice_id'    => Invoice::factory(),
            'client_id'     => Client::factory(),
            'file_path'     => 'payment-proofs/test/receipt.pdf',
            'original_name' => 'receipt.pdf',
            'file_type'     => 'pdf',
            'file_size'     => 12345,
            'note'          => null,
        ];
    }
}
