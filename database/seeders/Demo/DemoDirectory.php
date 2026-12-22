<?php

namespace Database\Seeders\Demo;

use App\Support\Demo\DemoAccounts;

/**
 * Stable keys for the records the demo parts hand to one another.
 *
 * Every part resolves what it needs from the DATABASE through these keys rather
 * than from objects passed between seeders. That is what lets a part run on its
 * own later — e.g. AdvisoryDemoSeeder after the module is switched on — against
 * a database another run populated.
 *
 *  - clients resolve by `clients.email` (unique);
 *  - cases resolve by `legal_cases.najiz_case_number` — unique within the demo,
 *    and unlike `case_number` it does not depend on what was seeded first.
 */
final class DemoDirectory
{
    /** key => clients.email. The first four belong to CoreDemoSeeder. */
    private const CLIENT_EMAILS = [
        'waha'    => 'contact@alwaha-trading.sa',
        'amal'    => 'amal.alanazi@outlook.com',
        'rawasi'  => 'legal@rawasi-gulf.sa',
        'sanabel' => 'info@alsanabel-medical.sa',
        'ufuq'    => 'info@alufuq-plastics.sa',
        'khalid'  => 'khalid.f.alotaibi@gmail.com',
        'sara'    => 'sara.aldosari@outlook.com',
        'nasser'  => 'nasser.h.alqahtani@hotmail.com',
    ];

    /** key => legal_cases.najiz_case_number. The first two belong to CoreDemoSeeder. */
    private const CASES = [
        'bayan_commercial'   => '4530045678',
        'omar_labor'         => '4540056789',
        'waha_commercial'    => '4630045678',
        'ufuq_commercial'    => '4580090123',
        'nasser_criminal'    => '4620034567',
        'rawasi_realestate'  => '4550067890',
        'khalid_inheritance' => '4600012345',
        'rawasi_admin'       => '4560078901',
        'sanabel_labor'      => '4570089012',
        'ufuq_execution'     => '4590001234',
        'sara_labor'         => '4610023456',
        'bayan_supply'       => '4640056789',   // born from a legal request (AdvisoryDemoSeeder)
    ];

    public static function clientEmail(string $key): string
    {
        return DemoAccounts::portal()[$key]['email'] ?? self::CLIENT_EMAILS[$key];
    }

    public static function caseNajiz(string $key): string
    {
        return self::CASES[$key];
    }
}
