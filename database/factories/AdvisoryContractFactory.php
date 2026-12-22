<?php

namespace Database\Factories;

use App\Enums\AdvisoryContractStage;
use App\Enums\AdvisoryContractType;
use App\Models\AdvisoryContract;
use App\Models\Client;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<AdvisoryContract>
 */
class AdvisoryContractFactory extends Factory
{
    protected $model = AdvisoryContract::class;

    public function definition(): array
    {
        // A process-local counter, like LegalRequestFactory. NOT
        // NumberGenerator::nextAdvisoryContract(): the generator requires the
        // caller's transaction, and `count(n)->create()` expands every
        // definition BEFORE saving any row, so a MAX-based number would hand the
        // same value to all n and break the unique index.
        static $counter = 0;
        $counter++;

        $start = fake()->dateTimeBetween('-2 years', '-1 month');
        $end   = (clone $start)->modify('+1 year');

        return [
            'contract_number' => sprintf('AC-%03d', $counter),
            'client_id'       => Client::factory()->company(),
            'title'           => fake()->sentence(4),
            'type'            => fake()->randomElement(AdvisoryContractType::cases())->value,
            'counterparty'    => fake()->company(),
            'stage'           => AdvisoryContractStage::Draft->value,
            'start_date'      => $start,
            'end_date'        => $end,
            'renewal_date'    => null,
            'reminder_days'   => 30,
            'notes'           => null,
        ];
    }

    public function forClient(Client $client): static
    {
        return $this->state(['client_id' => $client->id]);
    }

    public function stage(AdvisoryContractStage $stage): static
    {
        return $this->state(['stage' => $stage->value]);
    }

    public function signed(): static
    {
        return $this->state(['stage' => AdvisoryContractStage::Signed->value]);
    }

    public function archived(): static
    {
        return $this->state(['stage' => AdvisoryContractStage::Archived->value]);
    }

    /**
     * Inside its own reminder window and never chased — the shape
     * `reminders:contracts` is meant to pick up.
     */
    public function expiringIn(int $days): static
    {
        return $this->state([
            'stage'                   => AdvisoryContractStage::Signed->value,
            'end_date'                => now()->addDays($days)->toDateString(),
            'reminder_days'           => 30,
            'expiry_reminder_sent_at' => null,
        ]);
    }

    public function renewingIn(int $days): static
    {
        return $this->state([
            'renewal_date'             => now()->addDays($days)->toDateString(),
            'reminder_days'            => 30,
            'renewal_reminder_sent_at' => null,
        ]);
    }

    /** A record born from a review with nothing filled in yet (D-08 path أ). */
    public function unclassified(): static
    {
        return $this->state([
            'type'         => null,
            'counterparty' => null,
            'start_date'   => null,
            'end_date'     => null,
        ]);
    }
}
