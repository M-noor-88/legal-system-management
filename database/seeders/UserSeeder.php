<?php

namespace Database\Seeders;

use App\Models\Role;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password;
use RuntimeException;

/**
 * The first account of a fresh install — one super account, never a known
 * password (SEC-05).
 *
 * It used to create `Admin@123456` and `Manager@123456` on every `db:seed`,
 * neither forced to change: the first thing anyone reading this repository
 * could do to a new install was sign in to it.
 *
 *  · production: ADMIN_EMAIL + ADMIN_PASSWORD are required (config
 *    `auth.seed_admin`), and the password must pass the system's policy;
 *  · elsewhere: a missing e-mail falls back to a local one and a missing
 *    password is generated and printed ONCE, here, to the console;
 *  · either way the account must change its password at first sign-in;
 *  · a second run, or an install that already has a super account, adds
 *    nothing.
 */
class UserSeeder extends Seeder
{
    public function run(): void
    {
        $superKey = Role::query()->where('is_super', true)->orderBy('id')->value('key');

        if ($superKey === null) {
            throw new RuntimeException('No super role exists — run RolesPermissionsSeeder before UserSeeder.');
        }

        if (User::query()->whereIn('role', Role::query()->where('is_super', true)->select('key'))->exists()) {
            $this->command?->info('A super account already exists — nothing seeded.');

            return;
        }

        $email     = config('auth.seed_admin.email');
        $password  = config('auth.seed_admin.password');
        $generated = false;

        if (app()->environment('production')) {
            if (blank($email) || blank($password)) {
                throw new RuntimeException('Set ADMIN_EMAIL and ADMIN_PASSWORD in .env before seeding a production database.');
            }
        } else {
            $email = filled($email) ? $email : 'admin@legaloffice.sa';

            if (blank($password)) {
                $password  = Str::password(16);
                $generated = true;
            }
        }

        $check = Validator::make(['password' => $password], ['password' => ['required', 'string', Password::defaults()]]);

        if ($check->fails()) {
            throw new RuntimeException('ADMIN_PASSWORD does not meet the password policy: at least 10 characters, with letters and numbers.');
        }

        User::create([
            'name'                 => 'حساب الإعداد الأول',
            'email'                => mb_strtolower(trim($email)),
            'password'             => $password,
            'role'                 => $superKey,
            'is_active'            => true,
            'must_change_password' => true,
        ]);

        if ($generated) {
            $this->command?->warn("First account: {$email} / {$password}");
            $this->command?->warn('This password is shown once and must be changed at first sign-in.');
        }
    }
}
