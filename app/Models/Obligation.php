<?php

namespace App\Models;

use App\Enums\ObligationRecurrence;
use App\Enums\ObligationStatus;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Obligation extends Model
{
    use HasFactory, HasUuids, Concerns\Audited, Concerns\ScopedVisibility;

    /**
     * Scope 'own' on `advisory.obligations.view` means "I am the one responsible
     * for it" — a third definition of ownership, per the catalogue. Note that an
     * obligation with nobody responsible is therefore invisible to a scope-'own'
     * user, which is why the list screen carries a «بلا مسؤول» figure for the
     * managers who can see everything.
     */
    public function scopeVisibleTo($query, User $user)
    {
        return $this->applyVisibility($query, $user, 'advisory.obligations.view',
            fn ($q) => $q->where('responsible_user_id', $user->id));
    }

    /**
     * Un-closed, un-reminded obligations whose reminder window has arrived —
     * `today` falls within [due_date − reminder_days, due_date]. A literal copy
     * of Task::scopeDueForReminder, including the PostgreSQL date arithmetic
     * that the partial index `(due_date) WHERE reminder_sent_at IS NULL AND
     * status = 'open'` is built to serve.
     *
     * Past-due rows drop out here on purpose: that is the overdue sweep's job,
     * not the reminder's.
     */
    public function scopeDueForReminder($query)
    {
        return $query
            ->whereNull('reminder_sent_at')
            ->where('status', ObligationStatus::Open->value)
            ->whereDate('due_date', '>=', now()->toDateString())
            ->whereRaw('due_date - reminder_days <= CURRENT_DATE');
    }

    protected $fillable = [
        'client_id', 'advisory_contract_id', 'responsible_user_id',
        'title', 'type', 'due_date', 'status',
        'reminder_days', 'reminder_sent_at',
        'recurrence', 'recurrence_until', 'completed_at', 'notes',
    ];

    protected function casts(): array
    {
        return [
            // `type` is DB-backed master data (lookups.obligation_type).
            'status'           => ObligationStatus::class,
            'recurrence'       => ObligationRecurrence::class,
            // `date:Y-m-d`, not `date` — see AdvisoryContract::casts().
            'due_date'         => 'date:Y-m-d',
            'recurrence_until' => 'date:Y-m-d',
            'reminder_sent_at' => 'datetime',
            'completed_at'     => 'datetime',
            'reminder_days'    => 'integer',
        ];
    }

    public function client(): BelongsTo
    {
        return $this->belongsTo(Client::class);
    }

    public function contract(): BelongsTo
    {
        return $this->belongsTo(AdvisoryContract::class, 'advisory_contract_id');
    }

    public function responsible(): BelongsTo
    {
        return $this->belongsTo(User::class, 'responsible_user_id');
    }
}
