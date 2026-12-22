<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Notifications\DatabaseNotification;

/**
 * Keeps the `notifications` table from growing forever.
 *
 * ⭐ ONLY read notifications are deleted. An unread one survives however old it
 * gets — "I never received a notification" must not become a defensible excuse
 * in a professional dispute, and a badge that silently loses its count is worse
 * than a large table.
 *
 * One DELETE statement, not a loop — the same shape as MarkOverdueObligations.
 * The cost is constant however many notifications the firm has accumulated,
 * which matters because this runs every night forever.
 *
 * ⚠️ No index is added on `created_at`, and that is deliberate rather than an
 * oversight. The DELETE seq-scans, but it runs once a night against an idle
 * server on a table that grows ~18,000 rows a year — milliseconds either way.
 * An index on `(created_at) WHERE read_at IS NOT NULL` would instead be
 * maintained on EVERY notification insert: a permanent cost on the hot write
 * path to speed up one nightly job. That is the wrong trade; do not "optimise"
 * it later without re-reading this paragraph.
 *
 * A plain command rather than Laravel's Prunable: `DatabaseNotification` is a
 * framework class that `Notifiable::notifications()` points at directly, so
 * MassPrunable would mean subclassing it AND overriding notifications() /
 * unreadNotifications() on both User and Client — four call sites that break if
 * any one of them is missed. Ten lines here avoid all of it.
 */
class PruneReadNotifications extends Command
{
    protected $signature   = 'notifications:prune {--days=90 : Read notifications older than this are deleted}';
    protected $description = 'Delete read notifications older than the retention window (unread are never deleted)';

    public function handle(): int
    {
        $days = max(1, (int) $this->option('days'));

        $count = DatabaseNotification::query()
            ->whereNotNull('read_at')
            ->where('created_at', '<', now()->subDays($days))
            ->delete();

        $this->info("Pruned {$count} read notification(s) older than {$days} day(s).");

        return self::SUCCESS;
    }
}
