<?php

namespace Database\Factories;

use App\Enums\TaskPriority;
use App\Enums\TaskStatus;
use App\Models\LegalRequest;
use App\Models\Task;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

class TaskFactory extends Factory
{
    protected $model = Task::class;

    public function definition(): array
    {
        return [
            'title'            => $this->faker->sentence(4),
            'case_id'          => null,
            'legal_request_id' => null,
            'assigned_to'      => User::factory(),
            'created_by'    => User::factory(),
            'priority'      => fake()->randomElement(TaskPriority::cases())->value,
            'status'        => TaskStatus::New->value,
            'due_date'         => fake()->dateTimeBetween('now', '+1 month'),
            'reminder_days'    => 1,
            'reminder_sent_at' => null,
            'description'      => null,
        ];
    }

    public function overdue(): static
    {
        return $this->state([
            'status'   => TaskStatus::New->value,
            'due_date' => now()->subDays(2)->toDateString(),
        ]);
    }

    public function completed(): static
    {
        return $this->state(['status' => TaskStatus::Completed->value]);
    }

    public function highPriority(): static
    {
        return $this->state(['priority' => TaskPriority::High->value]);
    }

    public function assignedTo(User $user): static
    {
        return $this->state(['assigned_to' => $user->id]);
    }

    public function createdBy(User $user): static
    {
        return $this->state(['created_by' => $user->id]);
    }

    /** Sub-task of an advisory request (D-14). */
    public function forLegalRequest(LegalRequest $request): static
    {
        return $this->state(['legal_request_id' => $request->id]);
    }
}
