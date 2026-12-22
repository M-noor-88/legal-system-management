<?php

namespace App\Models;

use App\Enums\ClientStatus;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use App\Notifications\ResetPasswordNotification;
use Illuminate\Notifications\Notifiable;

class Client extends Authenticatable
{
    use HasFactory, HasUuids, Notifiable, Concerns\HasNormalisedEmail, Concerns\ScopedVisibility;

    /**
     * Restrict a query to the companies whose LEGAL file the user may open.
     *
     * Scope 'own' means "I am on its legal team" — the definition the permission
     * catalogue gives for a company. Backed by `User::legalTeamClientIds()`,
     * which memoises the id list for the request, so this costs one query no
     * matter how many rows are filtered.
     *
     * NOTE the empty case is correct, not a bug: `whereIn` with an empty array
     * compiles to `0 = 1` in Laravel, so an adviser on no team sees NOTHING —
     * which is the honest answer. The failure mode to avoid is the opposite one,
     * where an empty list is treated as "no filter" and shows everything.
     *
     * This is deliberately separate from the administrative `clients.view`
     * gate — see ClientPolicy.
     */
    public function scopeVisibleToAdvisory($query, User $user)
    {
        return $this->applyVisibility($query, $user, 'advisory.companies.view',
            fn ($q) => $q->whereIn('id', $user->legalTeamClientIds()));
    }

    /** Corporate clients — the only ones that have a legal file (D-11). */
    public function scopeCompanies($query)
    {
        return $query->where('type', 'company');
    }

    protected $fillable = [
        'type',
        'name',
        'national_id',
        'company_name',
        'commercial_reg',
        'tax_number',
        'authorized_person',
        'phone',
        'email',
        'password',
        // Written by PortalAccountService only — never read from a form.
        'must_change_password',
        'city',
        'status',
        'portal_active',
        'email_enabled',
        'whatsapp_enabled',
        'sms_enabled',
        'notes',
    ];

    protected $hidden = [
        'password',
        'remember_token',
    ];

    /**
     * In-memory defaults mirroring the DB column defaults, so a freshly created
     * client resolves its notification channels correctly before it is refetched
     * (email on by default; WhatsApp/SMS opt-in from the portal).
     */
    protected $attributes = [
        'email_enabled'    => true,
        'whatsapp_enabled' => false,
        'sms_enabled'      => false,
    ];

    protected function casts(): array
    {
        return [
            // type is DB-backed master data (lookups.client_type).
            'status'           => ClientStatus::class,
            'portal_active'    => 'boolean',
            'must_change_password' => 'boolean',
            'email_enabled'    => 'boolean',
            'whatsapp_enabled' => 'boolean',
            'sms_enabled'      => 'boolean',
            'password'         => 'hashed',
        ];
    }

    /** The Arabic reset e-mail, linking to the PORTAL form (PLT-01). */
    public function sendPasswordResetNotification(#[\SensitiveParameter] $token): void
    {
        $this->notify(new ResetPasswordNotification($token));
    }

    public function cases(): HasMany
    {
        return $this->hasMany(LegalCase::class);
    }

    public function contracts(): HasMany
    {
        return $this->hasMany(FeeContract::class);
    }

    public function invoices(): HasMany
    {
        return $this->hasMany(Invoice::class);
    }

    public function receipts(): HasMany
    {
        return $this->hasMany(Receipt::class);
    }

    /* ── Advisory (corporate legal management) ──────────────────────────── */

    /** Named representatives inside the company — reference data, not logins (D-11). */
    public function contacts(): HasMany
    {
        return $this->hasMany(ClientContact::class);
    }

    /** The firm's standing legal team for this company. */
    public function legalTeam(): HasMany
    {
        return $this->hasMany(ClientLegalTeam::class);
    }

    public function legalRequests(): HasMany
    {
        return $this->hasMany(LegalRequest::class);
    }

    /**
     * The company's OWN contracts, which the firm reviews and archives (D-08) —
     * not to be confused with contracts(), the firm's fee agreements with this
     * client. Same word, opposite direction of obligation (D-16).
     */
    public function advisoryContracts(): HasMany
    {
        return $this->hasMany(AdvisoryContract::class);
    }

    /** The company's standing legal and regulatory deadlines (D-13). */
    public function obligations(): HasMany
    {
        return $this->hasMany(Obligation::class);
    }
}
