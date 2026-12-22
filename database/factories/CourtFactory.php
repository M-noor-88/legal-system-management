<?php

namespace Database\Factories;

use Illuminate\Database\Eloquent\Factories\Factory;

class CourtFactory extends Factory
{
    public function definition(): array
    {
        $courts = [
            ['name' => 'المحكمة التجارية',         'city' => 'الرياض'],
            ['name' => 'محكمة العمل',               'city' => 'جدة'],
            ['name' => 'المحكمة الإدارية',          'city' => 'الدمام'],
            ['name' => 'محكمة الاستئناف التجارية',  'city' => 'الرياض'],
            ['name' => 'محكمة التنفيذ',             'city' => 'مكة المكرمة'],
        ];

        $choice = fake()->randomElement($courts);

        return [
            'name' => $choice['name'] . ' — ' . fake()->numerify('دائرة ###'),
            'city' => $choice['city'],
        ];
    }
}
