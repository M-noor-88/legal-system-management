<?php

namespace Database\Factories;

use App\Models\Client;
use App\Models\LegalRequest;
use App\Models\RequestAttachment;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<RequestAttachment>
 */
class RequestAttachmentFactory extends Factory
{
    protected $model = RequestAttachment::class;

    public function definition(): array
    {
        return [
            'legal_request_id'      => LegalRequest::factory(),
            'uploaded_by_user_id'   => User::factory(),
            'uploaded_by_client_id' => null,
            'name'                  => fake()->words(3, true).'.pdf',
            'file_path'             => 'advisory-requests/'.fake()->uuid().'/'.fake()->uuid().'.pdf',
            'file_type'             => 'pdf',
            'file_size'             => fake()->numberBetween(10240, 5242880),
            // Matches the column default: a staff upload starts private.
            'is_internal'           => true,
        ];
    }

    public function forRequest(LegalRequest $request): static
    {
        return $this->state(['legal_request_id' => $request->id]);
    }

    /** Published to the company by the office. */
    public function shared(): static
    {
        return $this->state(['is_internal' => false]);
    }

    public function byClient(Client $client): static
    {
        return $this->state([
            'uploaded_by_user_id'   => null,
            'uploaded_by_client_id' => $client->id,
            'is_internal'           => false,
        ]);
    }
}
