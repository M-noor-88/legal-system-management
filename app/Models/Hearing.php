<?php

namespace App\Models;

use App\Enums\HearingStatus;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Hearing extends Model
{
    use HasFactory, HasUuids, Concerns\Audited, Concerns\ScopedVisibility;

    /**
     * Restrict a query to hearings the user may see. Scope 'own' = the hearing's
     * own lawyer, OR the case is one he handles (responsible lawyer or team
     * member) — so the responsible lawyer sees a colleague's sitting on his
     * file. The SQL twin of HearingPolicy::view().
     */
    public function scopeVisibleTo($query, User $user)
    {
        return $this->applyVisibility($query, $user, 'hearings.view',
            fn ($q) => $q->where(fn ($w) => LegalCase::orWhereCaseHandledBy(
                $w->where('hearings.lawyer_id', $user->id), $user, 'hearings.case_id')));
    }

    /** The hearing's case with a trustworthy `lawyer_id` (see LegalCase::caseOf()). */
    public function caseForAccess(): ?LegalCase
    {
        if (! $this->relationLoaded('legalCase')) {
            return $this->legalCase;   // a full row, cached on this instance
        }

        return LegalCase::caseOf($this->getRelation('legalCase'), $this->case_id);
    }

    protected $fillable = [
        'case_id', 'lawyer_id', 'court_id', 'court_division',
        'type', 'scheduled_at', 'status', 'reminder_days',
        'reminder_sent_at', 'notes',
    ];

    protected function casts(): array
    {
        return [
            // type is DB-backed master data (lookups.hearing_type).
            'status'           => HearingStatus::class,
            'scheduled_at'     => 'datetime',
            'reminder_sent_at' => 'datetime',
        ];
    }

    public function legalCase(): BelongsTo
    {
        return $this->belongsTo(LegalCase::class, 'case_id');
    }

    public function lawyer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'lawyer_id');
    }

    public function court(): BelongsTo
    {
        return $this->belongsTo(Court::class);
    }

    public function minutes(): HasOne
    {
        return $this->hasOne(HearingMinutes::class);
    }

    /**
     * Where the hearing stands at `$now` — the status column alone cannot say
     * it: a `scheduled` hearing whose time has passed is not upcoming, it is
     * waiting for its minutes. Computed, never stored. The frontend twin is
     * `hearingPhase()` in lib/statuses.ts; the SQL twin is
     * HearingSchedule::phaseCondition().
     *
     * @return 'upcoming'|'missing'|'held'|'cancelled'
     */
    public function phaseAt(CarbonInterface $now): string
    {
        return match ($this->status) {
            HearingStatus::Completed => 'held',
            HearingStatus::Cancelled => 'cancelled',
            default                  => $this->scheduled_at->lt($now) ? 'missing' : 'upcoming',
        };
    }

    /**
     * When the reminder goes out: `reminder_days` before the sitting, at 08:00
     * — the instant ScheduleHearingReminder delays its job to.
     */
    public function reminderAt(): ?CarbonInterface
    {
        return $this->scheduled_at?->copy()->subDays(max(0, (int) $this->reminder_days))->setTime(8, 0);
    }

    public function scopeScheduledTomorrow($query)
    {
        // A half-open range on the raw column, not whereDate(): the `::date` cast
        // cannot use the `scheduled_at` index. `scheduled_at` is a timestamp
        // WITHOUT time zone written in office time (Asia/Riyadh), so the day's
        // bounds in office time select exactly what the cast did.
        $from = now()->addDay()->startOfDay();

        return $query->where('scheduled_at', '>=', $from)
                     ->where('scheduled_at', '<', $from->copy()->addDay())
                     ->where('status', HearingStatus::Scheduled->value);
    }
}
