<?php

namespace App\Console\Commands;

use App\Support\Integrity\Invariant;
use App\Support\Integrity\InvariantRegistry;
use App\Support\Integrity\Violation;
use Illuminate\Console\Command;

/**
 * Checks the data against every registered invariant — read-only.
 *
 * Exit code 1 when any rule of severity `error` is broken, so a deployment
 * script or a scheduled run can act on it; warnings (statuses the nightly
 * sweeps have not caught up with yet) are reported but do not fail the run.
 *
 * Not scheduled here: whether it runs nightly, and who hears about it, is a
 * production-readiness decision (roadmap R2).
 */
class IntegrityCheck extends Command
{
    protected $signature = 'integrity:check
        {--module= : Only one module (finance, litigation, advisory, files, platform)}
        {--json : Machine-readable output}';

    protected $description = 'Check the data against every integrity rule (read-only)';

    /** Violations listed per rule before the rest are summarised. */
    private const SHOWN = 10;

    public function handle(): int
    {
        $module = $this->option('module');

        if ($module !== null && ! in_array($module, InvariantRegistry::modules(), true)) {
            $this->error("وحدة غير معروفة: {$module}. المتاح: ".implode('، ', InvariantRegistry::modules()));

            return self::INVALID;
        }

        $results = InvariantRegistry::check($module);
        $failed  = $results->contains(fn ($r) => $r['invariant']->severity() === Invariant::ERROR && $r['violations']->isNotEmpty());

        if ($this->option('json')) {
            $this->line(json_encode($results->map(fn ($r) => [
                'rule'       => class_basename($r['invariant']),
                'name'       => $r['invariant']->name(),
                'module'     => $r['invariant']->module(),
                'severity'   => $r['invariant']->severity(),
                'violations' => $r['violations']->map(fn (Violation $v) => $v->toArray())->all(),
            ])->all(), JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT));

            return $failed ? self::FAILURE : self::SUCCESS;
        }

        foreach ($results as ['invariant' => $rule, 'violations' => $violations]) {
            if ($violations->isEmpty()) {
                $this->line("  <fg=green>✓</> {$rule->name()}");

                continue;
            }

            $mark = $rule->severity() === Invariant::ERROR ? '<fg=red>✗</>' : '<fg=yellow>!</>';
            $this->line("  {$mark} {$rule->name()} — {$violations->count()}");

            foreach ($violations->take(self::SHOWN) as $v) {
                $this->line("      · {$v->subject}".($v->detail !== '' ? " — {$v->detail}" : ''));
            }

            if ($violations->count() > self::SHOWN) {
                $this->line('      … و'.($violations->count() - self::SHOWN).' غيرها');
            }
        }

        $errors   = $results->filter(fn ($r) => $r['invariant']->severity() === Invariant::ERROR)->sum(fn ($r) => $r['violations']->count());
        $warnings = $results->filter(fn ($r) => $r['invariant']->severity() === Invariant::WARNING)->sum(fn ($r) => $r['violations']->count());

        $this->newLine();
        $this->line("مخالفات: {$errors} · تنبيهات: {$warnings}");

        return $failed ? self::FAILURE : self::SUCCESS;
    }
}
