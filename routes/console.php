<?php

use App\Support\Features;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Schedule::command('tasks:update-overdue')->dailyAt('00:05')->timezone('Asia/Riyadh');
Schedule::command('invoices:mark-overdue')->dailyAt('09:00')->timezone('Asia/Riyadh');

// Sprint 7 — reminders & monthly summary
Schedule::command('reminders:hearings')->dailyAt('08:00')->timezone('Asia/Riyadh');
Schedule::command('reminders:tasks')->dailyAt('07:30')->timezone('Asia/Riyadh');
// 09:05, not 09:00: it used to share the minute with invoices:mark-overdue,
// against the rule stated below. The two are order-independent by design —
// SendInvoiceReminderJob filters on `due_at` directly rather than on the status
// the sweep writes — so the split costs nothing and removes the contention.
Schedule::command('reminders:invoices')->dailyAt('09:05')->timezone('Asia/Riyadh');
// 06:00, not 07:00: on the first of each month it landed on reminders:obligations,
// putting two commands plus the worker in one minute twelve times a year.
Schedule::command('reports:monthly')->monthlyOn(1, '06:00')->timezone('Asia/Riyadh');

// ── S6 — advisory contracts & obligations ────────────────────────────────────
// Times are spread deliberately (§2.9): the queue worker below runs for at most
// 55 seconds each minute, so commands stacked in the same minute would starve
// each other's jobs. 00:15 is a slot added to the plan's original four —
// separate from the obligation sweep at 00:10 because "a signed contract has
// lapsed" and "an obligation is late" are different facts on different tables,
// and one command doing both would be named after neither.
//
// All five are registered only where the office bought the module. This is the
// single guard for them: the scheduler is their only caller in production, and
// one gate here is clearer than five early-returns in five handle() methods. It
// also covers the downgrade case, where the tables still hold data — without it
// an office that stopped paying for the module would keep receiving nightly
// reminders about records it can no longer open.
if (Features::enabled('advisory')) {
    Schedule::command('obligations:mark-overdue')->dailyAt('00:10')->timezone('Asia/Riyadh');
    Schedule::command('contracts:mark-expired')->dailyAt('00:15')->timezone('Asia/Riyadh');
    Schedule::command('reminders:obligations')->dailyAt('07:00')->timezone('Asia/Riyadh');
    Schedule::command('reminders:contracts')->dailyAt('07:15')->timezone('Asia/Riyadh');

    // ── S7 — unassigned-request escalation (D-04, layer 3) ───────────────────
    // 08:30, i.e. after the 07:00–08:00 reminder block has drained and before the
    // 09:00 invoice run. Deliberately mid-morning rather than at dawn: this one asks
    // a manager to DO something, and an alert that lands before anyone is at a desk
    // competes with the overnight batch for attention it needs all of.
    Schedule::command('advisory:flag-unassigned')->dailyAt('08:30')->timezone('Asia/Riyadh');
}

// ── Retention — keeping the fast-growing tables bounded ──────────────────────
// 02:00–02:30 because 00:20 through 06:59 is otherwise completely empty: these
// are the only commands here that DELETE, and they get a window where nothing
// else competes and no user is watching.
//
// Retention periods live on these lines rather than in a config file on purpose
// — the number and the hour it runs are one decision, and splitting them across
// two files is how one of them silently stops matching the other.
//
// ⚠️ `--force` on activitylog:clean is NOT optional. The Spatie command calls
// confirmToProceed(), so in production it would otherwise prompt, find no TTY,
// and exit 1 — a scheduled command that does nothing at all, forever, without a
// single error line.
Schedule::command('activitylog:clean --days=365 --force')
    ->dailyAt('02:00')->timezone('Asia/Riyadh')->withoutOverlapping();

// Read notifications only — unread survive at any age. See PruneReadNotifications.
Schedule::command('notifications:prune --days=90')
    ->dailyAt('02:15')->timezone('Asia/Riyadh')->withoutOverlapping();

// Weekly is enough: failures should be rare, and a fortnight is long enough to
// investigate one. NOT queue:prune-batches — Bus::batch is unused, so scheduling
// it would imply a protection that guards an always-empty table.
Schedule::command('queue:prune-failed --hours=336')
    ->weeklyOn(6, '02:30')->timezone('Asia/Riyadh')->withoutOverlapping();

// ── Queue worker (cPanel has no Supervisor) ──────────────────────────────────
// Drive the queue from the scheduler so a SINGLE cron entry (`schedule:run` every
// minute) processes BOTH the scheduled commands above AND all queued jobs
// (notifications, reminder emails, invoice PDFs). `--stop-when-empty` keeps each
// run short-lived; `withoutOverlapping` prevents two workers running at once
// (the lock self-clears after 10 minutes as a safety net).
Schedule::command('queue:work --stop-when-empty --max-time=55 --tries=3 --sleep=3')
    ->everyMinute()
    ->withoutOverlapping(10);
