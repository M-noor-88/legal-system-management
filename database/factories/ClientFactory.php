<?php

namespace Database\Factories;

use App\Enums\ClientStatus;
use App\Enums\ClientType;
use App\Enums\SaudiCity;
use App\Models\Client;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Facades\Hash;

/**
 * @extends Factory<Client>
 */
class ClientFactory extends Factory
{
    protected $model = Client::class;

    public function definition(): array
    {
        return [
            'type'              => ClientType::Individual->value,
            'name'              => fake()->name(),
            'national_id'       => '1' . fake()->numerify('#########'),
            'company_name'      => null,
            'commercial_reg'    => null,
            'tax_number'        => null,
            'authorized_person' => null,
            'phone'             => '+9665' . fake()->numerify('########'),
            'email'             => fake()->unique()->safeEmail(),
            'city'              => fake()->randomElement(SaudiCity::cases())->value,
            'status'            => ClientStatus::Active->value,
            'portal_active'     => true,
            'password'          => Hash::make('password'),
            'notes'             => null,
        ];
    }

    public function company(): static
    {
        return $this->state([
            'type'           => ClientType::Company->value,
            'company_name'   => fake()->company(),
            'commercial_reg' => (string) fake()->numerify('##########'),
            'tax_number'     => '3' . fake()->numerify('#############') . '3',
        ]);
    }

    public function portalInactive(): static
    {
        return $this->state(['portal_active' => false]);
    }
}
