<?php

namespace App\Support\Integrity\Invariants\Platform;

use App\Models\OfficeSetting;
use App\Support\Integrity\Invariant;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/** The office has exactly one settings row and it is row 1 (DATA-23). */
final class SingleOfficeSettingsRow extends Invariant
{
    public function name(): string
    {
        return 'إعدادات المنشأة صف واحد ومعرّفه 1';
    }

    public function module(): string
    {
        return 'platform';
    }

    public function violations(): Collection
    {
        $ids = DB::table('office_settings')->orderBy('id')->pluck('id')->all();

        return $ids === [OfficeSetting::ROW_ID]
            ? collect()
            : collect([$this->violation('office_settings', 'الصفوف الموجودة: '.($ids === [] ? 'لا شيء' : implode('، ', $ids)))]);
    }
}
