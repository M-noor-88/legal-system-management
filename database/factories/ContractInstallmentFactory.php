<?php

namespace Database\Factories;

use App\Enums\InstallmentStatus;
use App\Models\ContractInstallment;
use App\Models\FeeContract;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<ContractInstallment>
 */
class ContractInstallmentFactory extends Factory
{
    protected $model = ContractInstallment::class;

    public function definition(): array
    {
        $net = 25000;
        $tax = round($net * 0.15, 2);

        return [
            'contract_id'       => FeeContract::factory(),
            'installment_number' => 1,
            'amount_before_tax' => $net,
            'tax_amount'        => $tax,
            'total_amount'      => $net + $tax,
            'due_condition'     => 'دفعة',
            'due_date'          => null,
            'status'            => InstallmentStatus::Pending->value,
        ];
    }

    public function invoiced(): static
    {
        return $this->state(['status' => InstallmentStatus::Invoiced->value]);
    }

    public function paid(): static
    {
        return $this->state(['status' => InstallmentStatus::Paid->value]);
    }
}
