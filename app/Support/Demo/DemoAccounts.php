<?php

namespace App\Support\Demo;

use App\Enums\UserRole;

/**
 * The demo login accounts — ONE definition, read by three callers.
 *
 *  - CoreDemoSeeder creates them (litigation-only dataset);
 *  - FullDemoSeeder builds on CoreDemoSeeder, so the full dataset signs in with
 *    exactly the same accounts;
 *  - the public guide page (/guide) prints them for the presenter.
 *
 * Before this class the addresses lived as literals inside the seeder and as a
 * second copy in a hand-written HTML guide, and the two can only drift apart.
 *
 * 🔴 These are SHOWCASE credentials. The guide page lists an account only when
 * it actually exists in the database it is served from, so a firm's production
 * install — which never runs a demo seeder — prints none of them.
 */
final class DemoAccounts
{
    public const STAFF_PASSWORD = 'Demo@123456';

    public const CLIENT_PASSWORD = 'Client@123456';

    /**
     * Staff accounts, in the order the guide presents them.
     *
     * The role is a seed-time key constant (the only use left for UserRole);
     * what the role MEANS is read from the `roles` table at render time, never
     * from here — an admin may have re-composed it since.
     *
     * @return array<string, array{name:string, email:string, role:string}>
     */
    public static function staff(): array
    {
        return [
            'admin'      => ['name' => 'سلطان بن ناصر الشمري',     'email' => 'sultan.admin@almizanlaw.sa',     'role' => UserRole::SystemAdmin->value],
            'manager'    => ['name' => 'بدر بن عبدالرحمن الغامدي', 'email' => 'badr.manager@almizanlaw.sa',     'role' => UserRole::OfficeManager->value],
            'secretary'  => ['name' => 'هند بنت محمد القرني',      'email' => 'hind.secretary@almizanlaw.sa',   'role' => UserRole::Secretary->value],
            'lawyer'     => ['name' => 'ماجد بن سليمان الحمدان',   'email' => 'majed.lawyer@almizanlaw.sa',     'role' => UserRole::Lawyer->value],
            'accountant' => ['name' => 'لمياء بنت صالح البقمي',    'email' => 'lamya.accountant@almizanlaw.sa', 'role' => UserRole::Accountant->value],
        ];
    }

    /**
     * Client-portal logins. Only clients with `portal_active = true` sign in;
     * the demo's other clients are records without an account, on purpose.
     *
     * @return array<string, array{name:string, email:string}>
     */
    public static function portal(): array
    {
        return [
            'bayan' => ['name' => 'مؤسسة البيان للمقاولات العامة', 'email' => 'info@albayan-contracting.sa'],
            'omar'  => ['name' => 'عمر بن سعيد الشهراني',         'email' => 'omar.alshahrani@gmail.com'],
        ];
    }

    /** @return array{name:string, email:string, role:string} */
    public static function staffMember(string $key): array
    {
        return self::staff()[$key];
    }

    public static function staffEmail(string $key): string
    {
        return self::staff()[$key]['email'];
    }

    public static function portalEmail(string $key): string
    {
        return self::portal()[$key]['email'];
    }
}
