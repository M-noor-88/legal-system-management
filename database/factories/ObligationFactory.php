<?php

namespace Database\Factories;

use App\Enums\ObligationRecurrence;
use App\Enums\ObligationStatus;
use App\Enums\ObligationType;
use App\Models\AdvisoryContract;
use App\Models\Client;
use App\Models\Obligation;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Obligation>
 */
class ObligationFactory extends Factory
{
    protected $model = Obligation::class;

    public function definition(): array
    {
        return [
            'client_id'            => Client::factory()->company(),
            'advisory_contract_id' => null,
            'responsible_user_id'  => User::factory(),
            'title'                => fake()->sentence(4),
            'type'                 => fake()->randomElement(ObligationType::cases())->value,
            'due_date'             => fake()->dateTimeBetween('+1 week', '+6 months'),
            'status'               => ObligationStatus::Open->value,
            'reminder_days'        => 7,
            'reminder_sent_at'     => null,
            'recurrence'           => ObligationRecurrence::None->value,
            'recurrence_until'     => null,
            'completed_at'         => null,
            'notes'                => null,
        ];
    }

    public function forClient(Client $client): static
    {
        return $this->state(['client_id' => $client->id]);
    }

    public function forContract(AdvisoryContract $contract): static
    {
        return $this->state([
            'advisory_contract_id' => $contract->id,
            'client_id'            => $contract->client_id,
        ]);
    }

    public function responsibleFor(User $user): static
    {
        return $this->state(['responsible_user_id' => $user->id]);
    }

    public function unassigned(): static
    {
        return $this->state(['responsible_user_id' => null]);
    }

    public function recurring(ObligationRecurrence $every, ?string $until = null): static
    {
        return $this->state([
            'recurrence'       => $every->value,
            'recurrence_until' => $until,
        ]);
    }

    /** Past its date and still open — what `obligations:mark-overdue` sweeps. */
    public function pastDue(): static
    {
        return $this->state([
            'due_date' => now()->subDays(3)->toDateString(),
            'status'   => ObligationStatus::Open->value,
        ]);
    }

    public function dueIn(int $days): static
    {
        return $this->state(['due_date' => now()->addDays($days)->toDateString()]);
    }

    public function done(): static
    {
        return $this->state([
            'status'       => ObligationStatus::Done->value,
            'completed_at' => now(),
        ]);
    }
}
