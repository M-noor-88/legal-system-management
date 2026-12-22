<?php

namespace App\Enums;

/**
 * How often an obligation comes back around (D-13).
 *
 * Recurrence is what justifies `obligations` being its own table at all: without
 * it the entity is ~85% a copy of `tasks`. Licence renewals, regulatory replies
 * and standing meetings are recurring by nature, and closing one generates the
 * next automatically (ObligationService::complete) so the office never depends
 * on someone's memory.
 *
 * ⭐ months() returns an int rather than a CarbonInterval on purpose. Adding a
 * one-month interval to 2026-01-31 yields 2026-03-03 in PHP — DateTime overflows
 * short months instead of clamping — which would walk a month-end obligation off
 * its date and eventually skip February entirely. The service therefore calls
 * `addMonthsNoOverflow($months)`, and this enum hands it a count, not an
 * interval that already baked in the wrong arithmetic.
 */
enum ObligationRecurrence: string
{
    case None        = 'none';
    case Monthly     = 'monthly';
    case Quarterly   = 'quarterly';
    case SemiAnnual  = 'semi_annual';
    case Annual      = 'annual';

    public function label(): string
    {
        return match($this) {
            self::None       => 'لا يتكرر',
            self::Monthly    => 'شهري',
            self::Quarterly  => 'ربع سنوي',
            self::SemiAnnual => 'نصف سنوي',
            self::Annual     => 'سنوي',
        };
    }

    /** @return list<array{value:string, name:string}> */
    public static function options(): array
    {
        return array_map(
            fn (self $case) => ['value' => $case->value, 'name' => $case->label()],
            self::cases(),
        );
    }

    /**
     * Months to advance the due date by, or null when this obligation does not
     * come back. Pair it with Carbon's `addMonthsNoOverflow()` — see the class
     * docblock for why the plain `add()` is wrong here.
     */
    public function months(): ?int
    {
        return match($this) {
            self::None       => null,
            self::Monthly    => 1,
            self::Quarterly  => 3,
            self::SemiAnnual => 6,
            self::Annual     => 12,
        };
    }

    public function repeats(): bool
    {
        return $this !== self::None;
    }
}
