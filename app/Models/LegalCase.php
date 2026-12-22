<?php

namespace App\Models;

use App\Enums\CaseOutcome;
use App\Enums\CaseStatus;
use App\Enums\LegalRequestStatus;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class LegalCase extends Model
{
    use HasFactory, HasUuids, Concerns\Audited, Concerns\ScopedVisibility;

    protected $table = 'legal_cases';

    /**
     * Restrict a query to cases the user may see. Scope 'own' = the cases the
     * user HANDLES: he is the responsible lawyer (`lawyer_id`) or he sits on the
     * case team (`case_team`). The SQL twin of isHandledBy() — CasePolicy::view
     * reads that one, and the two must stay identical.
     */
    public function scopeVisibleTo($query, User $user)
    {
        return $this->applyVisibility($query, $user, 'cases.view',
            fn ($q) => $q->where(fn ($w) => $w
                ->where('legal_cases.lawyer_id', $user->id)
                ->orWhereIn('legal_cases.id', self::teamCaseIds($user))));
    }

    /**
     * `{$column} IN (cases the user handles)` — for a child table (hearings,
     * tasks, documents) whose 'own' scope follows the case. Two IN sub-selects
     * OR-ed inside ONE group, so the caller's other conditions stay outside it.
     * Never filtered in PHP.
     */
    public static function whereCaseHandledBy($query, User $user, string $column = 'case_id')
    {
        return $query->where(fn ($w) => self::orWhereCaseHandledBy($w, $user, $column));
    }

    /** The OR-able body of whereCaseHandledBy(), for a group that has other owners too. */
    public static function orWhereCaseHandledBy($query, User $user, string $column = 'case_id')
    {
        return $query
            ->orWhereIn($column, fn ($s) => $s->select('id')->from('legal_cases')->where('lawyer_id', $user->id))
            ->orWhereIn($column, self::teamCaseIds($user));
    }

    /** `SELECT case_id FROM case_team WHERE user_id = ?` — a sub-select, never a loaded list. */
    private static function teamCaseIds(User $user): \Closure
    {
        return fn ($s) => $s->select('case_id')->from('case_team')->where('user_id', $user->id);
    }

    /** @var array<string, bool> team membership per user id, memoised on THIS instance */
    private array $teamMemo = [];

    /** The responsible lawyer of the file — the narrow owner of its write rights. */
    public function isLawyer(User $user): bool
    {
        return $this->lawyer_id !== null && $this->lawyer_id === $user->id;
    }

    /** On the case team (`case_team`). Reads a loaded `team` relation when there is one. */
    public function hasOnTeam(User $user): bool
    {
        if ($this->relationLoaded('team')) {
            return $this->team->contains('user_id', $user->id);
        }

        if (! $this->exists) {
            return false;
        }

        return $this->teamMemo[$user->id] ??= $this->team()->where('user_id', $user->id)->exists();
    }

    /** Lawyer OR team member — the PHP twin of scopeVisibleTo()'s 'own' branch. */
    public function isHandledBy(User $user): bool
    {
        return $this->isLawyer($user) || $this->hasOnTeam($user);
    }

    /**
     * The responsible lawyer of a child's case, without trusting a half-loaded
     * relation: `legalCase:id,case_number` carries no `lawyer_id`, and reading
     * null there would silently deny the lawyer his own file.
     */
    public static function caseOf(?self $loaded, ?string $caseId): ?self
    {
        if ($caseId === null) {
            return null;
        }

        if ($loaded !== null && array_key_exists('lawyer_id', $loaded->getAttributes())) {
            return $loaded;
        }

        return self::query()->find($caseId, ['id', 'lawyer_id', 'status']);
    }

    /**
     * Whether the file still accepts work. `closed` and `completed` are the two
     * terminal statuses the rest of the code already treats as "closed".
     */
    public function isOpen(): bool
    {
        return ! in_array($this->status, [CaseStatus::Closed, CaseStatus::Completed], true);
    }

    /**
     * The one server-side guard for "a closed case is read-only". Every write
     * path on a case or its children (parties, team, notes, documents,
     * hearings, tasks, portal uploads) calls this before writing. 422, Arabic.
     */
    public function assertOpen(string $message = 'القضية مغلقة ولا تقبل أي تعديل.'): void
    {
        abort_unless($this->isOpen(), 422, $message);
    }

    protected $fillable = [
        'case_number',
        'client_id',
        'lawyer_id',
        'court_id',
        'court_division',
        'subject',
        'type',
        'client_role',
        'najiz_case_number',
        'najiz_url',
        'description',
        'status',
        'outcome',
        'closing_note',
        'filed_at',
        'closed_at',
    ];

    protected function casts(): array
    {
        return [
            // `type` + `client_role` are DB-backed master data (lookups), stored
            // as plain strings so admin-added values are valid — see LookupRegistry.
            'status'      => CaseStatus::class,
            'outcome'     => CaseOutcome::class,
            // `date:Y-m-d`, not `date` (DATA-01): a plain `date` cast serialises
            // through toJSON() in UTC, so 2026-05-16 left the server as
            // "2026-05-15T21:00:00Z" and every form re-saved it a day earlier.
            'filed_at'    => 'date:Y-m-d',
            'closed_at'   => 'date:Y-m-d',
        ];
    }

    public function client(): BelongsTo
    {
        return $this->belongsTo(Client::class);
    }

    public function lawyer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'lawyer_id');
    }

    public function court(): BelongsTo
    {
        return $this->belongsTo(Court::class);
    }

    public function hearings(): HasMany
    {
        return $this->hasMany(Hearing::class, 'case_id');
    }

    public function parties(): HasMany
    {
        return $this->hasMany(CaseParty::class, 'case_id');
    }

    public function notes(): HasMany
    {
        return $this->hasMany(CaseNote::class, 'case_id');
    }

    public function team(): HasMany
    {
        return $this->hasMany(CaseTeam::class, 'case_id');
    }

    public function documents(): HasMany
    {
        return $this->hasMany(Document::class, 'case_id');
    }

    public function tasks(): HasMany
    {
        return $this->hasMany(Task::class, 'case_id');
    }

    public function contracts(): HasMany
    {
        return $this->hasMany(FeeContract::class, 'case_id');
    }

    /* ── Advisory (D-07) ────────────────────────────────────────────────── */

    /**
     * The advisory request this case was born from, if any. There is NO
     * `source_request_id` column: the link lives once, on
     * `legal_requests.case_id`, and the request's status tells the two meanings
     * apart. `converted` = this case came out of that request.
     */
    public function sourceRequest(): HasOne
    {
        return $this->hasOne(LegalRequest::class, 'case_id')
            ->where('status', LegalRequestStatus::Converted->value);
    }

    /** Every advisory request pointing at this case, converted or referential. */
    public function advisoryRequests(): HasMany
    {
        return $this->hasMany(LegalRequest::class, 'case_id');
    }
}
