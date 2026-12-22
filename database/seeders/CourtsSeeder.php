<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class CourtsSeeder extends Seeder
{
    public function run(): void
    {
        $courts = [
            ['name' => 'المحكمة التجارية', 'city' => 'الرياض'],
            ['name' => 'المحكمة العمالية', 'city' => 'الرياض'],
            ['name' => 'محكمة الأحوال الشخصية', 'city' => 'الرياض'],
            ['name' => 'المحكمة الجزائية', 'city' => 'الرياض'],
            ['name' => 'المحكمة الإدارية', 'city' => 'الرياض'],
            ['name' => 'محكمة الاستئناف التجارية', 'city' => 'الرياض'],
            ['name' => 'المحكمة العامة', 'city' => 'الرياض'],
            ['name' => 'المحكمة التجارية', 'city' => 'جدة'],
            ['name' => 'المحكمة العمالية', 'city' => 'جدة'],
            ['name' => 'محكمة الأحوال الشخصية', 'city' => 'جدة'],
            ['name' => 'المحكمة الجزائية', 'city' => 'جدة'],
            ['name' => 'المحكمة العامة', 'city' => 'جدة'],
            ['name' => 'المحكمة التجارية', 'city' => 'الدمام'],
            ['name' => 'المحكمة العمالية', 'city' => 'الدمام'],
            ['name' => 'المحكمة العامة', 'city' => 'الدمام'],
            ['name' => 'المحكمة التجارية', 'city' => 'مكة المكرمة'],
            ['name' => 'المحكمة العامة', 'city' => 'مكة المكرمة'],
            ['name' => 'المحكمة التجارية', 'city' => 'المدينة المنورة'],
            ['name' => 'المحكمة العامة', 'city' => 'المدينة المنورة'],
            ['name' => 'المحكمة التجارية', 'city' => 'الطائف'],
            ['name' => 'المحكمة العامة', 'city' => 'الطائف'],
            ['name' => 'المحكمة العامة', 'city' => 'أبها'],
            ['name' => 'المحكمة العامة', 'city' => 'تبوك'],
            ['name' => 'المحكمة العامة', 'city' => 'حائل'],
        ];

        $now = now();
        foreach ($courts as &$court) {
            $court['created_at'] = $now;
            $court['updated_at'] = $now;
        }

        DB::table('courts')->insert($courts);
    }
}
