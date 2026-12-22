<?php

namespace App\Support\Integrity;

use Illuminate\Support\Collection;

/**
 * A rule the data must always satisfy, written ONCE as a query that finds the
 * records breaking it (roadmap §3, layer 3).
 *
 * The same rule serves three readers: the demo-seeder test (the seed obeys
 * every rule), a section's own tests (a cascade keeps the rule true), and
 * `php artisan integrity:check` on a real office's data. Read-only, always.
 *
 * Severity:
 *  - error   — the data is wrong: a ledger that does not add up, a review
 *              of nothing, a file row with no file.
 *  - warning — the data is late: a status the nightly sweep has not caught
 *              up with yet. Wrong after the sweep has run; harmless before.
 */
abstract class Invariant
{
    public const ERROR = 'error';

    public const WARNING = 'warning';

    /** Arabic, as an operator reads it in the check's output. */
    abstract public function name(): string;

    /** finance | litigation | advisory | files | platform */
    abstract public function module(): string;

    /** @return Collection<int, Violation> */
    abstract public function violations(): Collection;

    public function severity(): string
    {
        return self::ERROR;
    }

    protected function violation(string $subject, string $detail = ''): Violation
    {
        return new Violation($subject, $detail);
    }
}
