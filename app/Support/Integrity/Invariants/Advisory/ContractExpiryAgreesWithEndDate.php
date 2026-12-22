<?php

namespace App\Support\Integrity\Invariants\Advisory;

use App\Enums\AdvisoryContractStage;
use App\Models\AdvisoryContract;
use App\Support\Integrity\Invariant;
use Illuminate\Support\Collection;

/** What `contracts:mark-expired` (00:15) establishes — a signed contract past its end is «منتهٍ». */
final class ContractExpiryAgreesWithEndDate extends Invariant
{
    public function name(): string
    {
        return 'عقود الشركات «المنتهية» تطابق تاريخ النهاية (بعد الكنس الليلي)';
    }

    public function module(): string
    {
        return 'advisory';
    }

    public function severity(): string
    {
        return self::WARNING;
    }

    public function violations(): Collection
    {
        $today = today()->toDateString();

        return collect()
            ->concat(AdvisoryContract::where('stage', AdvisoryContractStage::Signed->value)->where('end_date', '<', $today)->get()
                ->map(fn ($c) => $this->violation($c->contract_number, "موقّع وانتهى في {$c->end_date?->toDateString()}")))
            ->concat(AdvisoryContract::where('stage', AdvisoryContractStage::Expired->value)->where('end_date', '>=', $today)->get()
                ->map(fn ($c) => $this->violation($c->contract_number, "«منتهٍ» ونهايته {$c->end_date?->toDateString()} لم تأتِ")))
            ->values();
    }
}
