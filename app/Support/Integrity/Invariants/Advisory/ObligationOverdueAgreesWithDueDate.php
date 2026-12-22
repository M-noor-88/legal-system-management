<?php

namespace App\Support\Integrity\Invariants\Advisory;

use App\Enums\ObligationStatus;
use App\Models\Obligation;
use App\Support\Integrity\Invariant;
use Illuminate\Support\Collection;

/** What `obligations:mark-overdue` (00:10) establishes — late, not wrong, before it runs. */
final class ObligationOverdueAgreesWithDueDate extends Invariant
{
    public function name(): string
    {
        return 'حالة «متأخر» للالتزامات تطابق تاريخ الاستحقاق (بعد الكنس الليلي)';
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
            ->concat(Obligation::where('status', ObligationStatus::Open->value)->where('due_date', '<', $today)->get()
                ->map(fn ($o) => $this->violation($o->title, "استحقاقه {$o->due_date?->toDateString()} مضى وما زال «مفتوحاً»")))
            ->concat(Obligation::where('status', ObligationStatus::Overdue->value)->where('due_date', '>=', $today)->get()
                ->map(fn ($o) => $this->violation($o->title, "«متأخر» واستحقاقه {$o->due_date?->toDateString()} لم يأتِ")))
            ->values();
    }
}
