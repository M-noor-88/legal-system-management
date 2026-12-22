<?php

namespace Database\Seeders\Demo;

use App\Enums\ClientStatus;
use App\Enums\ClientType;
use App\Models\Client;
use App\Models\OfficeSetting;
use App\Support\Demo\DemoAccounts;
use Illuminate\Support\Facades\DB;

/**
 * Part 1 — the firm itself: its letterhead, its staff's recent activity, and
 * the clients beyond the four CoreDemoSeeder registers.
 *
 * The extra clients are RECORDS, not accounts: none has portal access, so the
 * logins stay exactly the ones in DemoAccounts. They exist to give the other
 * parts something real to work on — three companies with legal files, three
 * individuals with live disputes.
 */
class OfficeDemoSeeder extends DemoSeederPart
{
    /** The generic letterhead OfficeSettingsSeeder installs. Only that one is replaced. */
    private const DEFAULT_OFFICE_NAME = 'مكتب المحاماة';

    public function run(): void
    {
        $this->letterhead();
        $this->staffActivity();
        $this->clients();
        $this->backdateCoreClients();
    }

    /**
     * The office profile printed on every invoice and in its ZATCA QR code.
     *
     * Replaced only while it is still the placeholder — a firm that already
     * typed its own details into /settings keeps them.
     */
    private function letterhead(): void
    {
        $office = OfficeSetting::current();

        if ($office === null || $office->office_name !== self::DEFAULT_OFFICE_NAME) {
            return;
        }

        $office->update([
            'office_name' => 'مكتب الميزان للمحاماة والاستشارات القانونية',
            'tax_number'  => '310458796300003',
            'address'     => 'طريق الملك فهد، حي العليا، الرياض 12214، المملكة العربية السعودية',
            'phone'       => '0114658800',
            'email'       => 'info@almizanlaw.sa',
            'bank_name'   => 'مصرف الراجحي',
            'bank_iban'   => 'SA4480000204608016243187',
        ]);

        $this->say('Office: letterhead set (name, VAT number, address, bank)');
    }

    /**
     * Accounts that were opened a year ago and signed in recently — so the
     * users screen shows «آخر دخول» instead of a column of dashes.
     *
     * Query-builder writes: `users` is not audited, and nothing here is news.
     */
    private function staffActivity(): void
    {
        $lastLogin = [
            'admin'      => $this->day(-1, 9, 12),
            'manager'    => $this->notAfterNow($this->day(0, 8, 5)),
            'secretary'  => $this->notAfterNow($this->day(0, 7, 52)),
            'lawyer'     => $this->notAfterNow($this->day(0, 8, 31)),
            'accountant' => $this->day(-1, 16, 40),
        ];

        foreach (DemoAccounts::staff() as $key => $account) {
            DB::table('users')->where('email', $account['email'])->update([
                'last_login_at' => $lastLogin[$key],
                'created_at'    => $this->day(-365, 9, 0),
            ]);
        }
    }

    /** Three companies and three individuals — none with a portal login. */
    private function clients(): void
    {
        $rows = [
            'rawasi' => [
                'type'              => ClientType::Company->value,
                'name'              => 'فيصل بن سعود الراشد',
                'company_name'      => 'شركة رواسي الخليج للتطوير العقاري',
                'commercial_reg'    => '1010778899',
                'tax_number'        => '310556677800003',
                'authorized_person' => 'فيصل بن سعود الراشد',
                'phone'             => '0112233445',
                'city'              => 'riyadh',
                'notes'             => 'مطوّر عقاري — قضايا إيجارية وإدارية، وملف قانوني نشط لعقود التطوير والشراكات.',
                'since'             => 160,
            ],
            'sanabel' => [
                'type'              => ClientType::Company->value,
                'name'              => 'عبدالرحمن بن حمد الزهراني',
                'company_name'      => 'مجموعة السنابل الطبية',
                'commercial_reg'    => '4030889911',
                'tax_number'        => '311778899000003',
                'authorized_person' => 'عبدالرحمن بن حمد الزهراني',
                'phone'             => '0126677889',
                'city'              => 'jeddah',
                'notes'             => 'مجموعة مستشفيات خاصة — دعاوى عمالية وتراخيص صحية ومراجعة عقود الكوادر.',
                'since'             => 175,
            ],
            'ufuq' => [
                'type'              => ClientType::Company->value,
                'name'              => 'إبراهيم بن يوسف الخالدي',
                'company_name'      => 'مصنع الأفق للصناعات البلاستيكية',
                'commercial_reg'    => '2050334455',
                'tax_number'        => '310112233400003',
                'authorized_person' => 'إبراهيم بن يوسف الخالدي',
                'phone'             => '0138899001',
                'city'              => 'dammam',
                'notes'             => 'مصنع في المدينة الصناعية الثانية — مطالبات تجارية وتنفيذ أحكام.',
                'since'             => 305,
            ],
            'khalid' => [
                'type'        => ClientType::Individual->value,
                'name'        => 'خالد بن فهد العتيبي',
                'national_id' => '1029384756',
                'phone'       => '0504455667',
                'city'        => 'riyadh',
                'notes'       => 'وكيل عن الورثة في قسمة تركة عقارية.',
                'since'       => 125,
            ],
            'sara' => [
                'type'        => ClientType::Individual->value,
                'name'        => 'سارة بنت علي الدوسري',
                'national_id' => '1076543210',
                'phone'       => '0547788990',
                'city'        => 'khobar',
                'notes'       => 'موكّلة في دعوى إنهاء غير مشروع لعقد العمل.',
                'since'       => 38,
            ],
            'nasser' => [
                'type'        => ClientType::Individual->value,
                'name'        => 'ناصر بن حمد القحطاني',
                'national_id' => '1012345678',
                'phone'       => '0539988776',
                'city'        => 'riyadh',
                'notes'       => 'موكّل في دعوى جزائية انتهت بالحكم بعدم الإدانة.',
                'since'       => 265,
            ],
        ];

        foreach ($rows as $key => $row) {
            $since = $this->day(-$row['since'], 10, 30);
            unset($row['since']);

            Client::create($row + [
                'email'         => DemoDirectory::clientEmail($key),
                'status'        => ClientStatus::Active->value,
                'portal_active' => false,
                'created_at'    => $since,
                'updated_at'    => $since,
            ]);
        }

        $this->say('Clients: 6 more (3 companies, 3 individuals) — records only, no portal logins');
    }

    /**
     * CoreDemoSeeder's clients were created "now"; give them the age their
     * cases imply, so a list sorted by date reads in a sensible order.
     */
    private function backdateCoreClients(): void
    {
        foreach (['bayan' => 250, 'waha' => 335, 'omar' => 340, 'amal' => 50] as $key => $daysAgo) {
            DB::table('clients')->where('email', DemoDirectory::clientEmail($key))->update([
                'created_at' => $this->day(-$daysAgo, 11, 0),
                'updated_at' => $this->day(-$daysAgo, 11, 0),
            ]);
        }
    }
}
