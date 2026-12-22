<?php

namespace App\Models;

use App\Models\Concerns\Audited;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Storage;

class OfficeSetting extends Model
{
    // The IBAN, bank and tax number print on every invoice: a silent change
    // there redirects the office's money. Every edit is in the audit trail.
    use Audited;

    protected $table = 'office_settings';

    protected $fillable = [
        'office_name', 'tax_number', 'address', 'phone',
        'email', 'logo_path', 'bank_name', 'bank_iban',
    ];

    protected $appends = ['logo_url'];

    /** The office's single settings row. */
    public const ROW_ID = 1;

    /**
     * The settings row — the ONE way to read it.
     *
     * The table holds a single row with id 1, but nothing used to guarantee it:
     * the seeder inserted without an id (the sequence outlives test rollbacks)
     * and every reader called an unordered first(), so with two rows PostgreSQL
     * may hand back either (DATA-23). Ordered by id, the answer is stable.
     *
     * Not memoised: a long-running queue worker would keep a stale copy after
     * the office edits its settings, and this is one indexed read.
     */
    public static function current(): ?self
    {
        return static::query()->orderBy('id')->first();
    }

    /**
     * The settings row, created empty on a fresh install. `tax_number` is
     * NOT NULL, so firstOrCreate() with only a name used to fail with a 500
     * on an empty table (DATA-21).
     */
    public static function currentOrCreate(): self
    {
        return static::current() ?? static::query()->forceCreate([
            'id'          => self::ROW_ID,
            'office_name' => 'مكتب المحاماة',
            'tax_number'  => '',
        ]);
    }

    /** A storage path never reaches the audit trail (CLAUDE.md, private file storage). */
    protected function notAudited(): array
    {
        return ['logo_path'];
    }

    public function getLogoUrlAttribute(): ?string
    {
        // Root-relative URL so the logo resolves against whatever host/port the
        // app is served from (dev: 127.0.0.1:8000 or localhost; prod: the real
        // domain) instead of being pinned to APP_URL. Requires `storage:link`.
        return $this->logo_path ? '/storage/'.ltrim($this->logo_path, '/') : null;
    }
}
