<?php

namespace App\Models\Concerns;

use Spatie\Activitylog\LogOptions;
use Spatie\Activitylog\Traits\LogsActivity;

/**
 * The one audit configuration every business model shares (PLT-09, roadmap
 * §2 principle 11). Before R0 seven models carried seven identical copies of
 * getActivitylogOptions(); each roadmap section now adds `use Audited` to the
 * models it touches instead of a new copy.
 *
 * What is never written to the audit trail, whatever the model's $fillable:
 * credentials, and storage paths — `file_path` never crosses the wire, and the
 * activity page is a wire (CLAUDE.md, private file storage).
 */
trait Audited
{
    use LogsActivity;

    /** @var list<string> */
    protected static array $neverAudited = ['password', 'remember_token', 'file_path'];

    public function getActivitylogOptions(): LogOptions
    {
        return LogOptions::defaults()
            ->logFillable()
            ->logExcept([...static::$neverAudited, ...$this->notAudited()])
            ->logOnlyDirty()
            ->dontSubmitEmptyLogs();
    }

    /**
     * Fields this model leaves out of its diffs on top of the shared list —
     * bookkeeping that changes on its own (a last-sign-in stamp) and would
     * otherwise bury the changes somebody actually made.
     *
     * @return list<string>
     */
    protected function notAudited(): array
    {
        return [];
    }
}
