<?php

namespace Database\Factories;

use App\Models\Client;
use App\Models\ClientContact;
use App\Models\LegalRequest;
use App\Models\RequestComment;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<RequestComment>
 */
class RequestCommentFactory extends Factory
{
    protected $model = RequestComment::class;

    public function definition(): array
    {
        return [
            'legal_request_id' => LegalRequest::factory(),
            'author_type'      => User::class,
            'author_id'        => User::factory(),
            'contact_id'       => null,
            'body'             => fake()->sentence(10),
            'is_internal'      => false,
            'is_system'        => false,
        ];
    }

    public function forRequest(LegalRequest $request): static
    {
        return $this->state(['legal_request_id' => $request->id]);
    }

    public function byStaff(User $user): static
    {
        return $this->state(['author_type' => User::class, 'author_id' => $user->id]);
    }

    public function byClient(Client $client, ?ClientContact $contact = null): static
    {
        return $this->state([
            'author_type' => Client::class,
            'author_id'   => $client->id,
            'contact_id'  => $contact?->id,
            // A client can never author an internal note — enforced on the
            // server, mirrored here so a fixture cannot describe an impossible row.
            'is_internal' => false,
        ]);
    }

    public function internal(): static
    {
        return $this->state(['is_internal' => true]);
    }

    public function system(): static
    {
        return $this->state(['is_system' => true]);
    }
}
