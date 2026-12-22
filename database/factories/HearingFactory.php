<?php

namespace Database\Factories;

use App\Enums\HearingStatus;
use App\Enums\HearingType;
use App\Models\Court;
use App\Models\Hearing;
use App\Models\LegalCase;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

class HearingFactory extends Factory
{
    protected $model = Hearing::class;

    public function definition(): array
    {
        return [
            'case_id'       => LegalCase::factory(),
            'lawyer_id'     => User::factory()->state(['role' => 'lawyer']),
            'court_id'      => Court::inRandomOrder()->value('id') ?? 1,
            'type'          => fake()->randomElement(HearingType::cases())->value,
            'scheduled_at'  => fake()->dateTimeBetween('now', '+3 months'),
            'status'        => HearingStatus::Scheduled->value,
            'reminder_days' => 1,
        ];
    }

    public function past(): static
    {
        return $this->state([
            'scheduled_at' => fake()->dateTimeBetween('-3 months', '-1 day'),
        ]);
    }

    public function completed(): static
    {
        return $this->state([
            'status'       => HearingStatus::Completed->value,
            'scheduled_at' => fake()->dateTimeBetween('-3 months', '-1 day'),
        ]);
    }

    public function cancelled(): static
    {
        return $this->state(['status' => HearingStatus::Cancelled->value]);
    }

    public function forCase(LegalCase $case): static
    {
        return $this->state(['case_id' => $case->id]);
    }

    public function forLawyer(User $lawyer): static
    {
        return $this->state(['lawyer_id' => $lawyer->id]);
    }
}
