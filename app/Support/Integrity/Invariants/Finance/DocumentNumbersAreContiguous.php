<?php

namespace App\Support\Integrity\Invariants\Finance;

use App\Support\Integrity\Invariant;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * INV- and REC- run 1…n within each year with no gap and no repeat. Read
 * straight from the table so cancelled (soft-deleted) invoices still count:
 * a cancelled invoice keeps its number — it is never reissued.
 */
final class DocumentNumbersAreContiguous extends Invariant
{
    public function name(): string
    {
        return 'أرقام الفواتير والسندات متصلة لكل سنة بلا فجوة ولا تكرار';
    }

    public function module(): string
    {
        return 'finance';
    }

    public function violations(): Collection
    {
        $found = collect();

        foreach (['invoices' => 'invoice_number', 'receipts' => 'receipt_number'] as $table => $column) {
            $byYear = DB::table($table)->pluck($column)
                ->groupBy(fn (string $n) => explode('-', $n)[1] ?? '?');

            foreach ($byYear as $year => $numbers) {
                $prefix   = explode('-', (string) $numbers->first())[0];
                $sequence = $numbers->map(fn (string $n) => (int) (explode('-', $n)[2] ?? 0))->sort()->values();
                $expected = collect(range(1, $sequence->count()));

                $missing  = $expected->diff($sequence)->values();
                $repeated = $sequence->duplicates()->values();

                if ($missing->isNotEmpty() || $repeated->isNotEmpty()) {
                    $found->push($this->violation(
                        "{$prefix}-{$year}",
                        trim(($missing->isNotEmpty() ? 'ناقص: '.$missing->implode('، ') : '')
                            .($repeated->isNotEmpty() ? ' مكرّر: '.$repeated->implode('، ') : '')),
                    ));
                }
            }
        }

        return $found;
    }
}
