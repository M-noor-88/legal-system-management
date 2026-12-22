<?php

namespace Database\Seeders;

use App\Models\OfficeSetting;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class OfficeSettingsSeeder extends Seeder
{
    public function run(): void
    {
        // Row 1, written explicitly (DATA-23). A plain insert took its id from the
        // sequence, which survives test rollbacks — so "the" settings row could be
        // 7, and a second seed added a second row. insertOrIgnore keeps a re-run
        // from overwriting what the office has since entered.
        DB::table('office_settings')->insertOrIgnore([
            'id'          => OfficeSetting::ROW_ID,
            'office_name' => 'مكتب المحاماة',
            'tax_number'  => '300000000000003',
            'address'     => 'الرياض، المملكة العربية السعودية',
            'phone'       => '0112345678',
            'email'       => 'info@legaloffice.sa',
            'logo_path'   => null,
            'bank_name'   => 'البنك الأهلي السعودي',
            'bank_iban'   => 'SA0000000000000000000000',
            'created_at'  => now(),
            'updated_at'  => now(),
        ]);

        // An explicit id does not advance the sequence; move it past the row so
        // any later insert cannot collide with id 1.
        DB::statement(
            "SELECT setval(pg_get_serial_sequence('office_settings', 'id'), "
            .'GREATEST((SELECT COALESCE(MAX(id), 1) FROM office_settings), 1))'
        );
    }
}
