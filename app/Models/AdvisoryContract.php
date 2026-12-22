<?php

namespace App\Models;

use App\Enums\AdvisoryContractStage;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class AdvisoryContract extends Model
{
    use HasFactory, HasUuids, Concerns\Audited, Concerns\ScopedVisibility;

    /**
     * Restrict a query to contracts the user may see. Scope 'own' on
     * `advisory.contracts.view` means "companies I am on the legal team of" —
     * a different definition of ownership from requests (assignee) and
     * obligations (responsible), exactly as the catalogue documents.
     *
     * Backed by User::legalTeamClientIds(), which memoises the id list for the
     * request, so this costs one query no matter how many rows are filtered.
     * An adviser on no team sees nothing — `whereIn` with an empty array
     * compiles to `0 = 1`, which is the honest answer.
     */
    public function scopeVisibleTo($query, User $user)
    {
        return $this->applyVisibility($query, $user, 'advisory.contracts.view',
            fn ($q) => $q->whereIn('client_id', $user->legalTeamClientIds()));
    }

    /**
     * Contracts whose RENEWAL window has opened and that have not been chased
     * yet. Mirrors Task::scopeDueForReminder, including the PostgreSQL date
     * arithmetic (`date - integer` yields a date), which is what the
     * (renewal_date) index serves.
     *
     * SIGNED contracts only. An archived contract is out of service, and a
     * draft or reviewed one is not yet in force: renewing (or warning about the
     * expiry of) a contract nobody has signed is meaningless — the dates on an
     * unsigned record are proposed terms, not obligations. The expiry sweep
     * reads the same stage, so a warning and the sweep that follows it always
     * describe the same set.
     */
    public function scopeDueForRenewalReminder($query)
    {
        return $query
            ->whereNull('renewal_reminder_sent_at')
            ->whereNotNull('renewal_date')
            ->where('stage', AdvisoryContractStage::Signed->value)
            ->whereDate('renewal_date', '>=', now()->toDateString())
            ->whereRaw('renewal_date - reminder_days <= CURRENT_DATE');
    }

    /**
     * The other half of ق-3. Deliberately a separate scope reading a separate
     * stamp: one shared `reminder_sent_at` would let the renewal notice consume
     * it and the expiry notice would then never fire at all.
     */
    public function scopeDueForExpiryReminder($query)
    {
        return $query
            ->whereNull('expiry_reminder_sent_at')
            ->whereNotNull('end_date')
            ->where('stage', AdvisoryContractStage::Signed->value)
            ->whereDate('end_date', '>=', now()->toDateString())
            ->whereRaw('end_date - reminder_days <= CURRENT_DATE');
    }

    /**
     * The storage path never crosses the wire (CLAUDE.md, private file storage).
     * Read pages ship a shaped payload; this is the second guard, for the day
     * a refactor hands the raw model to a page. Server code still reads the
     * attribute — $hidden only affects serialisation.
     */
    protected $hidden = ['file_path'];

    protected $fillable = [
        'contract_number', 'client_id', 'title', 'type', 'counterparty', 'stage',
        'start_date', 'end_date', 'renewal_date',
        'reminder_days', 'renewal_reminder_sent_at', 'expiry_reminder_sent_at',
        'file_path', 'file_name', 'file_size', 'notes',
    ];

    protected function casts(): array
    {
        return [
            // `type` is DB-backed master data (lookups.advisory_contract_type),
            // stored as a plain string so admin-added values stay valid.
            'stage'                    => AdvisoryContractStage::class,
            // `date:Y-m-d`, not `date` — all three are calendar facts. A plain
            // date cast serialises through UTC and renders a day early for every
            // client east of Greenwich. resources/js/lib/dates.ts relies on this.
            'start_date'               => 'date:Y-m-d',
            'end_date'                 => 'date:Y-m-d',
            'renewal_date'             => 'date:Y-m-d',
            // These two are genuine instants and stay datetimes.
            'renewal_reminder_sent_at' => 'datetime',
            'expiry_reminder_sent_at'  => 'datetime',
            'reminder_days'            => 'integer',
            'file_size'                => 'integer',
        ];
    }

    public function client(): BelongsTo
    {
        return $this->belongsTo(Client::class);
    }

    /**
     * Every review this contract has been through — the hero of the contract
     * page (D-08). A contract commonly collects several over its life: an
     * initial review, an addendum, a renewal. Ordered oldest-first because it
     * reads as a history.
     */
    public function requests(): HasMany
    {
        return $this->hasMany(LegalRequest::class)->oldest();
    }

    /** Deadlines generated from this contract — typically its renewal. */
    public function obligations(): HasMany
    {
        return $this->hasMany(Obligation::class)->orderBy('due_date');
    }

    /** Does the office hold a copy of the contract itself? */
    public function hasFile(): bool
    {
        return $this->file_path !== null;
    }
}
