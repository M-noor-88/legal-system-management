<?php

namespace Database\Factories;

use App\Domain\Cases\Services\NumberGenerator;
use App\Enums\ContractStatus;
use App\Enums\ContractType;
use App\Models\Client;
use App\Models\FeeContract;
use App\Models\LegalCase;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<FeeContract>
 */
class FeeContractFactory extends Factory
{
    protected $model = FeeContract::class;

    public function definition(): array
    {
        return [
            'contract_number'    => NumberGenerator::nextContract(),
            'client_id'          => Client::factory(),
            'case_id'            => null,
            'type'               => ContractType::Fixed->value,
            'amount'             => 75000,
            'tax_inclusive'      => false,
            'installments_count' => 3,
            'status'             => ContractStatus::PendingApproval->value,
            'terms'              => null,
            'client_approved_at' => null,
        ];
    }

    public function active(): static
    {
        return $this->state([
            'status'             => ContractStatus::Active->value,
            'client_approved_at' => now(),
            'approved_via'       => FeeContract::VIA_PORTAL,
            'approved_at'        => now(),
        ]);
    }

    public function completed(): static
    {
        return $this->state([
            'status'             => ContractStatus::Completed->value,
            'client_approved_at' => now()->subMonth(),
            'approved_via'       => FeeContract::VIA_PORTAL,
            'approved_at'        => now()->subMonth(),
        ]);
    }

    public function rejected(): static
    {
        return $this->state(['status' => ContractStatus::Rejected->value]);
    }

    public function cancelled(): static
    {
        return $this->state(['status' => ContractStatus::Cancelled->value]);
    }

    public function taxInclusive(): static
    {
        return $this->state(['tax_inclusive' => true]);
    }

    public function forClient(Client $client): static
    {
        return $this->state(['client_id' => $client->id]);
    }

    public function forCase(LegalCase $case): static
    {
        return $this->state([
            'case_id'   => $case->id,
            'client_id' => $case->client_id,
        ]);
    }
}
