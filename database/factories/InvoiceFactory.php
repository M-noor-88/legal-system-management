<?php

namespace Database\Factories;

use App\Domain\Cases\Services\NumberGenerator;
use App\Enums\InvoiceStatus;
use App\Models\Client;
use App\Models\ContractInstallment;
use App\Models\Invoice;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Invoice>
 */
class InvoiceFactory extends Factory
{
    protected $model = Invoice::class;

    public function definition(): array
    {
        $subtotal = 25000;
        $tax      = round($subtotal * 0.15, 2);

        return [
            'invoice_number' => NumberGenerator::nextInvoice(),
            'client_id'      => Client::factory(),
            'contract_id'    => null,
            'installment_id' => null,
            'issued_at'      => now()->toDateString(),
            'due_at'         => now()->addWeek()->toDateString(),
            'subtotal'       => $subtotal,
            'tax_amount'     => $tax,
            'total'          => $subtotal + $tax,
            'status'         => InvoiceStatus::Sent->value,
            'notes'          => null,
        ];
    }

    public function draft(): static
    {
        return $this->state(['status' => InvoiceStatus::Draft->value]);
    }

    public function paid(): static
    {
        return $this->state(['status' => InvoiceStatus::Paid->value]);
    }

    public function partiallyPaid(): static
    {
        return $this->state(['status' => InvoiceStatus::PartiallyPaid->value]);
    }

    public function overdue(): static
    {
        return $this->state([
            'status' => InvoiceStatus::Overdue->value,
            'due_at' => now()->subWeek()->toDateString(),
        ]);
    }

    /** Past due but not yet flagged — for the mark-overdue command test. */
    public function pastDue(): static
    {
        return $this->state(['due_at' => now()->subDays(3)->toDateString()]);
    }

    public function forClient(Client $client): static
    {
        return $this->state(['client_id' => $client->id]);
    }

    public function forInstallment(ContractInstallment $installment): static
    {
        return $this->state([
            'installment_id' => $installment->id,
            'contract_id'    => $installment->contract_id,
            'client_id'      => $installment->contract->client_id,
        ]);
    }
}
