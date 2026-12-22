<?php

namespace App\Console\Commands;

use App\Models\Document;
use App\Models\PaymentProof;
use Illuminate\Console\Command;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Storage;
use Throwable;

/**
 * One-shot migration of every confidential upload off the web-exposed `public`
 * disk and onto the private `secure` disk.
 *
 * `file_path` is stored RELATIVE ('documents/{case}/x.pdf'), so this is a file
 * move, not a data migration — no column changes, nothing to roll back in the
 * database. Rolling back is two `mv` commands, which is deliberately NOT exposed
 * as a --reverse flag: re-exposing every client document should not be a
 * one-liner.
 *
 * The office logo (`office/`) is left on the public disk on purpose — the
 * settings screen renders it as <img src="/storage/office/…">.
 */
class MigrateSecureStorage extends Command
{
    protected $signature = 'storage:migrate-secure {--dry-run : Report what would happen without touching any file}';

    protected $description = 'Move case documents and payment proofs off the web-exposed public disk onto the private secure disk';

    /** The only directories that move. `office/` stays public. */
    private const DIRECTORIES = ['documents', 'payment-proofs'];

    private bool $dry = false;

    /** Paths that could not be moved safely — they must not be swept as orphans. */
    private array $untouchable = [];

    private bool $failed = false;

    /** label => [moved, skipped, deduped, conflicts, missing, invalid] */
    private array $tallies = [];

    private int $orphansMoved = 0;

    /** @var list<string> human-readable lines for the attention list */
    private array $issues = [];

    /** Every confidential file on the public disk when the command started. */
    private array $inventory = [];

    public function handle(): int
    {
        $this->dry = (bool) $this->option('dry-run');

        if ($this->dry) {
            $this->warn('DRY RUN — no file will be created, moved or deleted.');
        }

        if (! $this->preflight()) {
            return self::FAILURE;
        }

        // Inventory BEFORE the rename: once a whole directory has been renamed,
        // its files are no longer visible on the public disk, so orphans would be
        // moved silently and never reported.
        $this->inventory = $this->publicInventory();

        $this->renameDirectories();

        $this->reconcile('documents', Document::query());
        $this->reconcile('payment-proofs', PaymentProof::query());

        $this->sweepOrphans();

        return $this->report();
    }

    /* ── Phase 0 · preflight ──────────────────────────────────────────────── */

    private function preflight(): bool
    {
        $config = config('filesystems.disks.secure');

        if (! is_array($config)) {
            $this->error('The `secure` disk is not configured. Add it to config/filesystems.php first.');

            return false;
        }

        // If someone re-adds these, the disk becomes web-reachable again and this
        // whole migration is undone silently.
        if (isset($config['url']) || ! empty($config['serve'])) {
            $this->error('The `secure` disk must have no `url` and no `serve` — otherwise a route is registered for it.');

            return false;
        }

        if ($this->from()->path('') === $this->to()->path('')) {
            $this->error('The `public` and `secure` disks resolve to the same root. Refusing to run.');

            return false;
        }

        $this->line('  from: '.$this->from()->path(''));
        $this->line('  to:   '.$this->to()->path(''));

        if (! $this->dry) {
            File::ensureDirectoryExists($this->to()->path(''));
        }

        return true;
    }

    /* ── Phase 1 · directory rename (fast path) ───────────────────────────── */

    /**
     * Same-volume rename(2) is O(1) and atomic — independent of file count. The
     * per-row pass below then reconciles whatever this could not handle, so this
     * is purely an optimisation and is safe to skip.
     */
    private function renameDirectories(): void
    {
        foreach (self::DIRECTORIES as $dir) {
            $source = $this->from()->path($dir);
            $target = $this->to()->path($dir);

            if (! is_dir($source)) {
                continue;
            }

            $count = count($this->from()->allFiles($dir));

            if (is_dir($target)) {
                $this->line("  {$dir}: target already exists — leaving the per-row pass to reconcile {$count} file(s).");

                continue;
            }

            if ($this->dry) {
                $this->line("  {$dir}: would rename the whole directory ({$count} file(s)).");

                continue;
            }

            File::ensureDirectoryExists(dirname($target));

            if (@rename($source, $target)) {
                $this->line("  {$dir}: renamed ({$count} file(s)).");
            } else {
                $this->line("  {$dir}: rename failed (likely a cross-device root) — falling back to per-file copy.");
            }
        }
    }

    /* ── Phase 2 · per-row reconciliation ─────────────────────────────────── */

    /**
     * There is no "migrated" flag and `file_path` is identical on both disks, so
     * the database cannot tell us what has moved. The only truth is the pair
     * (exists on secure?, exists on public?) — four states, all handled.
     */
    private function reconcile(string $label, Builder $query): void
    {
        $tally = ['moved' => 0, 'skipped' => 0, 'deduped' => 0, 'conflicts' => 0, 'missing' => 0, 'invalid' => 0];

        $query->select(['id', 'file_path'])->chunkById(500, function ($rows) use (&$tally) {
            foreach ($rows as $row) {
                $path = (string) $row->file_path;

                if ($path === '') {
                    $tally['invalid']++;
                    $this->untouchable[$path] = true;
                    $this->issue("invalid  {$row->getTable()} {$row->id}: empty file_path");

                    continue;
                }

                $onSecure = $this->to()->exists($path);
                $onPublic = $this->from()->exists($path);

                match (true) {
                    $onSecure && ! $onPublic => $tally['skipped']++,
                    ! $onSecure && $onPublic => $this->movePath($path, $tally),
                    $onSecure && $onPublic   => $this->dedupe($path, $tally),
                    default                  => $this->recordMissing($row, $path, $tally),
                };
            }
        });

        $this->tallies[$label] = $tally;
    }

    private function movePath(string $path, array &$tally): void
    {
        if ($this->dry) {
            $tally['moved']++;

            return;
        }

        if ($this->transfer($path)) {
            $tally['moved']++;
        } else {
            $tally['conflicts']++;
            $this->untouchable[$path] = true;
            $this->failed = true;
            $this->issue("FAILED   could not move {$path}");
        }
    }

    /**
     * Present on both disks — a previous partial run. Delete the public copy only
     * when the two are provably identical; otherwise leave BOTH and report, so a
     * human decides which one is real.
     */
    private function dedupe(string $path, array &$tally): void
    {
        if ($this->identical($path)) {
            if (! $this->dry) {
                $this->from()->delete($path);
            }
            $tally['deduped']++;

            return;
        }

        $tally['conflicts']++;
        $this->untouchable[$path] = true;
        $this->failed = true;
        $this->issue("CONFLICT {$path} exists on both disks with different contents — nothing deleted.");
    }

    private function recordMissing(object $row, string $path, array &$tally): void
    {
        $tally['missing']++;
        $this->untouchable[$path] = true;
        // Pre-existing data, not something this command caused. Report it; never
        // delete the row — the metadata is still meaningful to the office.
        $this->issue("missing  {$row->getTable()} {$row->id}: {$path} is on neither disk");
    }

    /* ── Phase 3 · orphan sweep ───────────────────────────────────────────── */

    /**
     * Files with no database row. These exist: documents.case_id and
     * payment_proofs.invoice_id both cascadeOnDelete and neither model has a
     * `deleting` hook, so deleting a case or invoice orphans its files forever.
     *
     * An orphan of a deleted case is still a real client document sitting in the
     * web root, so leaving it behind would keep the vulnerability open for
     * exactly the files nobody is watching. Move them, list them, never delete
     * them — pruning is a separate human decision.
     */
    private function sweepOrphans(): void
    {
        $known = array_flip(array_merge(
            Document::pluck('file_path')->all(),
            PaymentProof::pluck('file_path')->all(),
        ));

        $moved = 0;

        // Walk the pre-rename inventory, not the disk: the fast path may already
        // have carried these across, and they still need reporting.
        foreach ($this->inventory as $path) {
            if (isset($known[$path]) || isset($this->untouchable[$path])) {
                continue;
            }

            $alreadyMoved = ! $this->dry && ! $this->from()->exists($path) && $this->to()->exists($path);

            if ($this->dry || $alreadyMoved || $this->transfer($path)) {
                $moved++;
                $this->issue("orphan   {$path} (no database row) — moved");
            } else {
                $this->failed = true;
                $this->issue("FAILED   could not move orphan {$path}");
            }
        }

        $this->orphansMoved = $moved;
    }

    /** @return list<string> */
    private function publicInventory(): array
    {
        $files = [];

        foreach (self::DIRECTORIES as $dir) {
            $files = array_merge($files, $this->from()->allFiles($dir));
        }

        return $files;
    }

    /* ── Primitives ───────────────────────────────────────────────────────── */

    /** rename() first; stream-copy + verify + delete as the cross-device fallback. */
    private function transfer(string $path): bool
    {
        $source = $this->from()->path($path);
        $target = $this->to()->path($path);

        File::ensureDirectoryExists(dirname($target));

        if (@rename($source, $target)) {
            return true;
        }

        try {
            $stream = $this->from()->readStream($path);

            if ($stream === null || $stream === false) {
                return false;
            }

            $this->to()->writeStream($path, $stream);

            if (is_resource($stream)) {
                fclose($stream);
            }
        } catch (Throwable) {
            return false;
        }

        // Only the copy path needs verification — rename() cannot half-succeed.
        if (! $this->to()->exists($path) || ! $this->identical($path)) {
            return false;
        }

        $this->from()->delete($path);

        return true;
    }

    private function identical(string $path): bool
    {
        try {
            if ($this->from()->size($path) !== $this->to()->size($path)) {
                return false;
            }

            return $this->from()->checksum($path) === $this->to()->checksum($path);
        } catch (Throwable) {
            return false;
        }
    }

    private function issue(string $line): void
    {
        $this->issues[] = $line;
    }

    private function from()
    {
        return Storage::disk('public');
    }

    private function to()
    {
        return Storage::disk('secure');
    }

    /* ── Report ───────────────────────────────────────────────────────────── */

    private function report(): int
    {
        $this->newLine();

        foreach ($this->tallies as $label => $t) {
            $this->line(sprintf(
                '%-16s moved=%d skipped=%d deduped=%d conflicts=%d missing=%d invalid=%d',
                $label.':',
                $t['moved'], $t['skipped'], $t['deduped'], $t['conflicts'], $t['missing'], $t['invalid'],
            ));
        }

        $this->line("orphans moved:   {$this->orphansMoved}");

        if ($this->issues !== []) {
            $this->newLine();
            $this->warn('Items needing attention:');
            foreach ($this->issues as $issue) {
                $this->line('  '.$issue);
            }
        }

        // The machine-checkable definition of "verified": nothing confidential is
        // left in the web root.
        $leftBehind = [];
        foreach (self::DIRECTORIES as $dir) {
            $leftBehind = array_merge($leftBehind, $this->from()->allFiles($dir));
        }

        $this->newLine();

        if (! $this->dry && $leftBehind !== []) {
            $this->error('The public disk still holds '.count($leftBehind).' confidential file(s):');
            foreach (array_slice($leftBehind, 0, 20) as $path) {
                $this->line('  '.$path);
            }

            return self::FAILURE;
        }

        if ($this->failed) {
            $this->error('Finished with failures — see the list above. Nothing was deleted for those items.');

            return self::FAILURE;
        }

        $this->info($this->dry
            ? 'Dry run complete. Re-run without --dry-run to apply.'
            : 'Done. The public disk now holds only the office logo.');

        return self::SUCCESS;
    }
}
