<?php

namespace App\Support\Integrity\Invariants\Litigation;

use App\Enums\HearingStatus;
use App\Models\Hearing;
use App\Support\Integrity\Invariant;
use Illuminate\Support\Collection;

/**
 * Minutes are what make a sitting «منعقدة» (HearingService::recordMinutes is
 * the only writer of that status): held ⇔ minuted, and nothing is held in the
 * future.
 */
final class HeldHearingsHaveMinutes extends Invariant
{
    public function name(): string
    {
        return 'الجلسة «منعقدة» إذا وفقط إذا كان لها محضر، ولا جلسة منعقدة في المستقبل';
    }

    public function module(): string
    {
        return 'litigation';
    }

    public function violations(): Collection
    {
        $label = fn (Hearing $h) => ($h->legalCase?->case_number ?? '—').' · '.$h->scheduled_at?->format('Y-m-d H:i');
        $with  = ['legalCase:id,case_number'];

        return collect()
            ->concat(Hearing::with($with)->where('status', HearingStatus::Completed->value)->doesntHave('minutes')->get()
                ->map(fn ($h) => $this->violation($label($h), 'منعقدة بلا محضر')))
            ->concat(Hearing::with($with)->where('status', '!=', HearingStatus::Completed->value)->has('minutes')->get()
                ->map(fn ($h) => $this->violation($label($h), "لها محضر وحالتها «{$h->status->value}»")))
            ->concat(Hearing::with($with)->where('status', HearingStatus::Completed->value)->where('scheduled_at', '>', now())->get()
                ->map(fn ($h) => $this->violation($label($h), 'منعقدة وموعدها لم يأتِ')))
            ->values();
    }
}
