<?php

namespace Database\Factories;

use App\Models\Client;
use App\Models\ClientContact;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<ClientContact>
 */
class ClientContactFactory extends Factory
{
    protected $model = ClientContact::class;

    public function definition(): array
    {
        return [
            'client_id'  => Client::factory()->company(),
            'name'       => fake()->name(),
            'position'   => fake()->randomElement([
                'مدير الشؤون القانونية', 'المدير المالي', 'مدير المشتريات', 'الرئيس التنفيذي',
            ]),
            'phone'      => '+9665'.fake()->numerify('########'),
            'email'      => fake()->unique()->safeEmail(),
            'is_primary' => false,
        ];
    }

    public function primary(): static
    {
        return $this->state(['is_primary' => true]);
    }

    public function forClient(Client $client): static
    {
        return $this->state(['client_id' => $client->id]);
    }
}
