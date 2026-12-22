<?php

namespace App\Support\Integrity\Invariants\Advisory;

use App\Domain\Advisory\Services\AdvisoryContractService;
use App\Enums\AdvisoryContractStage;
use App\Enums\LegalRequestStatus;
use App\Models\AdvisoryContract;
use App\Support\Integrity\Invariant;
use Illuminate\Support\Collection;

/**
 * Re-derives every derivable stage read-only — the same rule as
 * AdvisoryContractService::deriveStage(), over the same OPEN_REVIEW_STATUSES —
 * and reports any contract whose stored stage disagrees. Catches DATA-03 (an
 * edit resetting a reviewed contract to «مسودة») and DATA-05.
 */
final class DerivedContractStageMatchesRequests extends Invariant
{
    public function name(): string
    {
        return 'المرحلة المحسوبة لعقد الشركة تطابق حالة طلبات مراجعته';
    }

    public function module(): string
    {
        return 'advisory';
    }

    public function violations(): Collection
    {
        $open = array_map(fn (LegalRequestStatus $s) => $s->value, AdvisoryContractService::OPEN_REVIEW_STATUSES);

        return AdvisoryContract::query()
            ->whereIn('stage', [AdvisoryContractStage::Draft->value, AdvisoryContractStage::UnderReview->value, AdvisoryContractStage::Reviewed->value])
            ->withCount([
                'requests as open_reviews' => fn ($q) => $q->whereIn('status', $open),
                'requests as done_reviews' => fn ($q) => $q->where('status', LegalRequestStatus::Completed->value),
            ])
            ->get()
            ->map(function (AdvisoryContract $c) {
                $expected = match (true) {
                    $c->open_reviews > 0 => AdvisoryContractStage::UnderReview,
                    $c->done_reviews > 0 => AdvisoryContractStage::Reviewed,
                    default              => AdvisoryContractStage::Draft,
                };

                return $c->stage === $expected ? null
                    : $this->violation($c->contract_number, "مرحلته «{$c->stage->value}» والمحسوبة «{$expected->value}»");
            })
            ->filter()
            ->values();
    }
}
