<?php

namespace Database\Factories;

use App\Models\Document;
use App\Models\LegalCase;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Document>
 */
class DocumentFactory extends Factory
{
    protected $model = Document::class;

    public function definition(): array
    {
        return [
            'case_id'               => LegalCase::factory(),
            'uploaded_by'           => User::factory(),
            'name'                  => implode(' ', fake()->words(3)) . '.pdf',
            'file_path'             => 'documents/' . fake()->uuid() . '/file.pdf',
            'file_type'             => 'pdf',
            'file_size'             => fake()->numberBetween(10240, 5242880),
            'is_client_upload'      => false,
            'is_shared_with_client' => false,
        ];
    }

    public function shared(): static
    {
        return $this->state(['is_shared_with_client' => true]);
    }

    public function clientUpload(): static
    {
        return $this->state(['is_client_upload' => true, 'uploaded_by' => null]);
    }
}
