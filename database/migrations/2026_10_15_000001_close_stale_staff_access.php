<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/**
 * R1 — repair what the old rules left behind on an existing installation
 * (roadmap §2, principle 12). Data only, no schema; safe to run twice.
 *
 *  1. A switched-off staff account used to keep its sessions and its
 *     "remember me" token (SEC-03). End them, and cycle the token.
 *
 *  2. Every install seeded before R1 has two accounts with passwords printed
 *     in the repository (SEC-05). If either still opens with that password,
 *     mark it to be changed at the next sign-in — enforced from R1's second
 *     session. Only these two e-mails are checked; no other hash is touched.
 */
return new class extends Migration
{
    private const SEEDED = [
        'admin@legaloffice.sa'   => 'Admin@123456',
        'manager@legaloffice.sa' => 'Manager@123456',
    ];

    public function up(): void
    {
        $inactive = DB::table('users')->where('is_active', false)->pluck('id');

        foreach ($inactive as $id) {
            DB::table('sessions')->where('user_id', $id)->delete();
            DB::table('users')->where('id', $id)->update(['remember_token' => Str::random(60)]);
        }

        foreach (self::SEEDED as $email => $password) {
            $user = DB::table('users')->where('email', $email)->first(['id', 'password']);

            if ($user !== null && Hash::check($password, $user->password)) {
                DB::table('users')->where('id', $user->id)->update(['must_change_password' => true]);
            }
        }
    }

    /** Nothing to restore: an ended session and a known password are not state worth bringing back. */
    public function down(): void {}
};
