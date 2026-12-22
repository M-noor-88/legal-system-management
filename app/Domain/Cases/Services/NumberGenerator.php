<?php

namespace App\Domain\Cases\Services;

use Carbon\CarbonInterface;
use Illuminate\Database\QueryException;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use InvalidArgumentException;
use LogicException;

/**
 * Every human-facing document number in the system (DATA-07, roadmap R0).
 *
 * ONE allocation path for all six series: an advisory lock per series (and per
 * year, for the yearly ones), then MAX+1 on the numeric tail. The lock is
 * transaction-scoped, so the caller's transaction — the one that INSERTs the
 * row — owns the critical section; calling outside a transaction throws.
 *
 * Three layers guard a number (D-06): the lock serialises allocation, the
 * unique index is the last line of defence, and retryOnDuplicate() turns the
 * rare loss into a transparent retry instead of a 500.
 *
 * Yearly series (INV, REC) take their year from the DOCUMENT date — an invoice
 * issued on 2026-12-31 and saved on 2027-01-01 is INV-2026-…, not INV-2027-….
 * Their counter is four digits (D-13); the old two-digit format turned the
 * 100th invoice of a year into INV-YYYY-100 and broke string ordering. MAX
 * reads the numeric tail, so numbers issued in the old format continue.
 */
class NumberGenerator
{
    /**
     * series => [table, column, prefix, digits, yearly]
     *
     * @var array<string, array{0: string, 1: string, 2: string, 3: int, 4: bool}>
     */
    private const SERIES = [
        'case'              => ['legal_cases',        'case_number',     'C-',   4, false],
        'fee_contract'      => ['fee_contracts',      'contract_number', 'FC-',  3, false],
        'legal_request'     => ['legal_requests',     'request_number',  'LR-',  4, false],
        'advisory_contract' => ['advisory_contracts', 'contract_number', 'AC-',  3, false],
        'invoice'           => ['invoices',           'invoice_number',  'INV-', 4, true],
        'receipt'           => ['receipts',           'receipt_number',  'REC-', 4, true],
    ];

    /**
     * The next number of $series. MUST run inside the transaction that inserts
     * the row: `pg_advisory_xact_lock` dies with the transaction that took it,
     * so a lock taken anywhere else would be gone before the insert.
     *
     * Digits pad but never cap — case 10000 renders as C-10000.
     */
    public static function next(string $series, ?CarbonInterface $date = null): string
    {
        [$table, $column, $prefix, $digits, $yearly] = self::SERIES[$series]
            ?? throw new InvalidArgumentException("Unknown number series [{$series}].");

        if (DB::transactionLevel() === 0) {
            throw new LogicException(
                "NumberGenerator::next('{$series}') must run inside the transaction that inserts the row — ".
                'the advisory lock is released the moment its transaction ends.'
            );
        }

        if ($yearly) {
            $prefix .= ($date ?? Carbon::now())->format('Y').'-';
        }

        // Serialises allocation without locking the table or blocking a read.
        // Re-entrant for the same session, so a nested call is safe.
        DB::statement('SELECT pg_advisory_xact_lock(hashtext(?))', ["{$table}.{$column}:{$prefix}"]);

        // SUBSTRING is 1-based: the tail starts one past the prefix. The offset
        // is INLINED as an integer on purpose — bound as a parameter it arrives
        // typed as text, and PostgreSQL then resolves SUBSTRING(x FROM '3') to
        // the REGEX form, matching the digit 3 instead of slicing at position 3.
        $from = strlen($prefix) + 1;

        $max = (int) DB::table($table)
            ->where($column, 'like', str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], $prefix).'%')
            ->selectRaw("COALESCE(MAX(CAST(SUBSTRING({$column} FROM {$from}) AS INTEGER)), 0) AS max_num")
            ->value('max_num');

        return $prefix.str_pad((string) ($max + 1), $digits, '0', STR_PAD_LEFT);
    }

    public static function nextCase(): string
    {
        return self::next('case');
    }

    public static function nextContract(): string
    {
        return self::next('fee_contract');
    }

    /**
     * The next legal-request number, LR-XXXX.
     *
     * MUST be called from inside the caller's transaction — the same one that
     * INSERTs the row. `pg_advisory_xact_lock` is released when the transaction
     * that took it ends, so if this method opened and committed a transaction
     * of its own the lock would be gone BEFORE the insert and would serialise
     * nothing but the MAX() read. It is therefore the caller, not this method,
     * that owns the critical section.
     *
     * Unlike cases and contracts, requests arrive from company portals, so two
     * genuinely concurrent inserts are a real scenario rather than a
     * theoretical one. Three layers guard it (D-06): this lock serialises
     * allocation, the unique index on `request_number` is the last line of
     * defence, and retryOnDuplicate() below turns the rare loss into a
     * transparent retry instead of a 500.
     */
    public static function nextLegalRequest(): string
    {
        return self::next('legal_request');
    }

    /**
     * The next advisory-contract number, AC-XXX.
     *
     * Same contract as nextLegalRequest(), and for the same reason: a contract
     * record is created automatically alongside a `contract_review` request, so
     * two companies submitting reviews from their portals at the same moment
     * allocate two numbers concurrently. Must run inside the caller's
     * transaction — the advisory lock dies with the transaction that took it.
     *
     * AC-%03d matches FC-%03d rather than LR-%04d; the format pads to three
     * digits but does not cap, so contract 1000 simply renders as AC-1000.
     */
    public static function nextAdvisoryContract(): string
    {
        return self::next('advisory_contract');
    }

    /**
     * Run $callback, retrying when PostgreSQL rejects a duplicate key (SQLSTATE
     * 23505) — the third layer of D-06. Any other database error is rethrown
     * immediately: retrying a syntax error or a missing FK just delays it.
     *
     * The caller must open its transaction INSIDE the callback. A PostgreSQL
     * transaction is aborted by the failed statement and cannot be resumed
     * (25P02), so retrying within one would fail every time.
     *
     * @template T
     * @param  callable():T  $callback
     * @return T
     */
    public static function retryOnDuplicate(callable $callback, int $attempts = 3)
    {
        for ($attempt = 1; ; $attempt++) {
            try {
                return $callback();
            } catch (QueryException $e) {
                // Cast: PDO reports SQLSTATE as a string, but a hand-built
                // exception (and some drivers) can carry it as an int.
                if ($attempt >= $attempts || (string) $e->getCode() !== '23505') {
                    throw $e;
                }
            }
        }
    }

    /** @param  CarbonInterface|string|null  $issuedAt  the invoice's issue date — it owns the year */
    public static function nextInvoice(CarbonInterface|string|null $issuedAt = null): string
    {
        return self::next('invoice', self::date($issuedAt));
    }

    /** @param  CarbonInterface|string|null  $paidAt  the receipt's payment date — it owns the year */
    public static function nextReceipt(CarbonInterface|string|null $paidAt = null): string
    {
        return self::next('receipt', self::date($paidAt));
    }

    private static function date(CarbonInterface|string|null $date): ?CarbonInterface
    {
        return is_string($date) ? Carbon::parse($date) : $date;
    }
}
