<?php

namespace Database\Factories;

use App\Enums\CaseOutcome;
use App\Enums\CaseStatus;
use App\Enums\CaseType;
use App\Enums\ClientRole;
use App\Models\Client;
use App\Models\Court;
use App\Models\LegalCase;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

class LegalCaseFactory extends Factory
{
    protected $model = LegalCase::class;

    public function definition(): array
    {
        static $counter = 0;
        $counter++;

        return [
            'case_number'  => sprintf('C-%04d', $counter),
            'client_id'    => Client::factory(),
            'lawyer_id'    => User::factory()->state(['role' => 'lawyer']),
            'court_id'     => Court::inRandomOrder()->value('id') ?? 1,
            'subject'      => $this->faker->sentence(5),
            'type'         => $this->faker->randomElement(CaseType::cases())->value,
            'client_role'  => $this->faker->randomElement(ClientRole::cases())->value,
            'status'       => CaseStatus::Active->value,
            'filed_at'     => $this->faker->dateTimeBetween('-2 years', 'now'),
        ];
    }

    public function closed(): static
    {
        return $this->state([
            'status'    => CaseStatus::Closed->value,
            'outcome'   => CaseOutcome::Won->value,
            'closed_at' => now()->subDays(5),
        ]);
    }

    public function forLawyer(User $lawyer): static
    {
        return $this->state(['lawyer_id' => $lawyer->id]);
    }

    public function forClient(Client $client): static
    {
        return $this->state(['client_id' => $client->id]);
    }
}
