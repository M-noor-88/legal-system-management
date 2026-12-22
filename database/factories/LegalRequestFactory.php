<?php

namespace Database\Factories;

use App\Enums\LegalRequestSource;
use App\Enums\LegalRequestStatus;
use App\Enums\LegalRequestType;
use App\Enums\TaskPriority;
use App\Models\Client;
use App\Models\LegalRequest;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<LegalRequest>
 */
class LegalRequestFactory extends Factory
{
    protected $model = LegalRequest::class;

    public function definition(): array
    {
        // A process-local counter, like LegalCaseFactory. NOT
        // NumberGenerator::nextLegalRequest(): the generator requires the
        // caller's transaction, and `count(n)->create()` expands every
        // definition BEFORE saving any row, so a MAX-based number would hand
        // the same value to all n and break the unique index.
        static $counter = 0;
        $counter++;

        return [
            'request_number'           => sprintf('LR-%04d', $counter),
            'client_id'                => Client::factory()->company(),
            'contact_id'               => null,
            'type'                     => fake()->randomElement(LegalRequestType::cases())->value,
            'priority'                 => fake()->randomElement(TaskPriority::cases())->value,
            'status'                   => LegalRequestStatus::New->value,
            'source'                   => LegalRequestSource::Staff->value,
            'subject'                  => fake()->sentence(5),
            'description'              => null,
            'requesting_department'    => null,
            'assigned_to'              => null,
            'requested_by'             => null,
            'due_date'                 => fake()->dateTimeBetween('now', '+1 month'),
            'expected_days'            => fake()->numberBetween(1, 30),
            'requires_client_approval' => false,
            'case_id'                  => null,
        ];
    }

    /** Assigned and therefore already moving — `new` means "not assigned yet". */
    public function assignedTo(User $user): static
    {
        return $this->state([
            'assigned_to' => $user->id,
            'status'      => LegalRequestStatus::InProgress->value,
        ]);
    }

    public function forClient(Client $client): static
    {
        return $this->state(['client_id' => $client->id]);
    }

    public function withStatus(LegalRequestStatus $status): static
    {
        return $this->state(['status' => $status->value]);
    }

    public function requiringClientApproval(): static
    {
        return $this->state(['requires_client_approval' => true]);
    }

    public function fromPortal(): static
    {
        return $this->state(['source' => LegalRequestSource::Portal->value]);
    }
}
