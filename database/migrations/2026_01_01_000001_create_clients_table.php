<?php

use App\Enums\ClientStatus;
use App\Enums\ClientType;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('clients', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('type')->default(ClientType::Individual->value);
            $table->string('name', 150);
            $table->string('national_id', 10)->nullable();
            $table->string('company_name', 200)->nullable();
            $table->string('commercial_reg', 20)->nullable();
            $table->string('tax_number', 15)->nullable();
            $table->string('authorized_person', 150)->nullable();
            $table->string('phone', 20);
            $table->string('email', 150)->unique();
            $table->string('password', 255)->nullable();
            $table->string('city', 50);
            $table->string('status')->default(ClientStatus::Active->value);
            $table->boolean('portal_active')->default(false);
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->index('status');
            $table->index('type');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('clients');
    }
};
