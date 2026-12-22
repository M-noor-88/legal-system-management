<?php

namespace Database\Factories;

use App\Models\Client;
use App\Models\ClientLegalTeam;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<ClientLegalTeam>
 */
class ClientLegalTeamFactory extends Factory
{
    protected $model = ClientLegalTeam::class;

    public function definition(): array
    {
        return [
            'client_id'    => Client::factory()->company(),
            'user_id'      => User::factory()->state(['role' => 'lawyer']),
            'role_in_team' => fake()->randomElement(['مستشار رئيسي', 'مستشار مساعد', 'مراجع عقود']),
        ];
    }

    public function forClient(Client $client): static
    {
        return $this->state(['client_id' => $client->id]);
    }

    public function forUser(User $user): static
    {
        return $this->state(['user_id' => $user->id]);
    }
}
