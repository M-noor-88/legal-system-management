<?php

namespace Database\Factories;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Facades\Hash;

/**
 * @extends Factory<User>
 */
class UserFactory extends Factory
{
    protected static ?string $password = null;

    public function definition(): array
    {
        return [
            'name'      => fake()->name(),
            'email'     => fake()->unique()->safeEmail(),
            'password'  => static::$password ??= Hash::make('password'),
            'role'      => UserRole::Lawyer->value,
            'is_active' => true,
            'must_change_password' => false,
            'last_login_at' => null,
        ];
    }

    public function officeManager(): static
    {
        return $this->state(['role' => UserRole::OfficeManager->value]);
    }

    public function systemAdmin(): static
    {
        return $this->state(['role' => UserRole::SystemAdmin->value]);
    }

    public function inactive(): static
    {
        return $this->state(['is_active' => false]);
    }
}
