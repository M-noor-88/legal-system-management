<?php

namespace Database\Seeders\Demo;

use App\Models\Client;
use App\Models\LegalCase;
use App\Models\User;
use App\Support\Demo\DemoAccounts;
use Closure;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Spatie\Activitylog\CauserResolver;

/**
 * Shared plumbing for the parts of FullDemoSeeder.
 *
 * Three things every part needs and none should re-invent:
 *
 *  1. RESOLUTION BY STABLE KEY — staff by DemoAccounts, clients and cases by
 *     DemoDirectory, memoised per part (a handful of queries in total).
 *  2. DATES RELATIVE TO TODAY — the demo is seeded on whatever day someone runs
 *     it, so every date is an offset from today and the screens always read as
 *     "a firm in the middle of its year", never as a frozen snapshot.
 *  3. A CAUSER — the activity log records `causer = null` («النظام») for
 *     anything written from the console. asCauser() names the staff member who
 *     would have done it, so the audit trail reads like an office at work.
 */
abstract class DemoSeederPart extends Seeder
{
    /** @var array<string, User> */
    private array $staffMemo = [];

    /** @var array<string, Client> */
    private array $clientMemo = [];

    /** @var array<string, LegalCase> */
    private array $caseMemo = [];

    protected function staff(string $key): User
    {
        return $this->staffMemo[$key] ??= User::where('email', DemoAccounts::staffEmail($key))->firstOrFail();
    }

    protected function client(string $key): Client
    {
        return $this->clientMemo[$key] ??= Client::where('email', DemoDirectory::clientEmail($key))->firstOrFail();
    }

    protected function legalCase(string $key): LegalCase
    {
        return $this->caseMemo[$key] ??= LegalCase::where('najiz_case_number', DemoDirectory::caseNajiz($key))->firstOrFail();
    }

    /** Memoise a case this part has just created, so later lookups skip the query. */
    protected function rememberCase(string $key, LegalCase $case): void
    {
        $this->caseMemo[$key] = $case;
    }

    /* ── Dates ─────────────────────────────────────────────────────────── */

    /** Today shifted by $offset days (negative = past), at the given time. */
    protected function day(int $offset, int $hour = 10, int $minute = 0): Carbon
    {
        return today()->addDays($offset)->setTime($hour, $minute);
    }

    /**
     * A court sitting: like day(), but never on a Friday or Saturday — Saudi
     * courts sit Sunday to Thursday. A past date moves back to Thursday and a
     * future one forward to Sunday, so a past sitting never drifts into the
     * future (or the other way round) by being moved.
     */
    protected function courtDay(int $offset, int $hour = 9, int $minute = 0): Carbon
    {
        $date = $this->day($offset, $hour, $minute);

        while ($date->isFriday() || $date->isSaturday()) {
            $offset < 0 ? $date->subDay() : $date->addDay();
        }

        return $date;
    }

    /**
     * A day in the CURRENT calendar month, $daysAgo back when possible.
     *
     * The dashboard's «إيراد هذا الشهر» reads receipts paid this month; on the
     * 2nd of a month "three days ago" is last month and the tile would read 0.
     */
    protected function thisMonth(int $daysAgo, int $hour = 10, int $minute = 0): Carbon
    {
        $date = $this->day(-$daysAgo, $hour, $minute);
        $first = today()->startOfMonth()->setTime($hour, $minute);

        return $date->lt($first) ? $first : $date;
    }

    /** Never later than now — for a stamp that must already have happened. */
    protected function notAfterNow(Carbon $at): Carbon
    {
        return $at->gt(now()) ? now()->subMinutes(5) : $at;
    }

    /**
     * When a daily reminder sweep would have stamped a record: the morning the
     * window `[date − days, date]` opened, at the command's scheduled time — or
     * null when that morning has not arrived yet.
     */
    protected function reminderStamp(Carbon $date, int $days, int $hour, int $minute): ?Carbon
    {
        $opened = $date->copy()->startOfDay()->subDays($days)->setTime($hour, $minute);

        return $opened->lte(now()) ? $opened : null;
    }

    /* ── Audit trail ───────────────────────────────────────────────────── */

    /**
     * Activity rows whose moment is known exactly — activity id => when.
     *
     * The logger always writes "now". AuditTrailDemoSeeder moves every row of
     * this run to its subject's own created_at / updated_at, which is right for
     * a single create or a single change; a record that changed twice (approved,
     * then completed) needs each row pinned to its own moment, and asCauser()
     * records those here. Static because every part is a separate instance.
     *
     * @var array<int, Carbon>
     */
    public static array $activityMoments = [];

    /**
     * Run $write with $user recorded as the causer of every activity row it
     * produces — and, when $at is given, pin those rows to that moment.
     *
     * @template T
     * @param  Closure():T  $write
     * @return T
     */
    protected function asCauser(?Model $user, Closure $write, ?Carbon $at = null): mixed
    {
        $resolver = app(CauserResolver::class);
        $resolver->setCauser($user);
        $before = $at ? (int) DB::table('activity_log')->max('id') : 0;

        try {
            return $write();
        } finally {
            $resolver->setCauser(null);

            if ($at !== null) {
                foreach (DB::table('activity_log')->where('id', '>', $before)->pluck('id') as $id) {
                    self::$activityMoments[(int) $id] = $at->copy();
                }
            }
        }
    }

    protected function say(string $line): void
    {
        $this->command?->getOutput()->writeln("    <fg=gray>›</> {$line}");
    }
}
