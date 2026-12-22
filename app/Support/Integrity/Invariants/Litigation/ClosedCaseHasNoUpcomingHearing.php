<?php

namespace App\Support\Integrity\Invariants\Litigation;

use App\Enums\CaseStatus;
use App\Enums\HearingStatus;
use App\Models\Hearing;
use App\Support\Integrity\Invariant;
use Illuminate\Support\Collection;

/**
 * Closing a case cancels every sitting still ahead (CaseService::close), in
 * the same transaction. A closed case with a scheduled sitting in the future
 * means that step was skipped — and the reminders for it still reach the
 * lawyer and the client.
 *
 * «A held sitting is never in the future» is already HeldHearingsHaveMinutes'
 * third clause; it is not restated here.
 */
final class ClosedCaseHasNoUpcomingHearing extends Invariant
{
    public function name(): string
    {
        return 'لا جلسة مجدولة قادمة لقضية مغلقة';
    }

    public function module(): string
    {
        return 'litigation';
    }

    public function violations(): Collection
    {
        return Hearing::query()
            ->with('legalCase:id,case_number,status')
            ->where('status', HearingStatus::Scheduled->value)
            ->where('scheduled_at', '>', now())
            ->whereHas('legalCase', fn ($q) => $q->whereIn('status', [CaseStatus::Closed->value, CaseStatus::Completed->value]))
            ->orderBy('scheduled_at')
            ->get()
            ->map(fn (Hearing $h) => $this->violation(
                ($h->legalCase?->case_number ?? '—').' · '.$h->scheduled_at->format('Y-m-d H:i'),
                'القضية مغلقة والجلسة ما زالت مجدولة',
            ))
            ->values();
    }
}
