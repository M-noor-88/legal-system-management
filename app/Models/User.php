<?php

namespace App\Models;

use App\Models\Concerns\Audited;
use App\Models\Concerns\HasAdvisoryScope;
use App\Models\Concerns\HasNormalisedEmail;
use App\Models\Concerns\HasPermissions;
use App\Notifications\ResetPasswordNotification;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;

class User extends Authenticatable
{
    use Audited, HasAdvisoryScope, HasFactory, HasNormalisedEmail, HasPermissions, HasUuids, Notifiable;

    /**
     * The sign-in stamp moves on its own, and the forced-change flag follows
     * from a password event that is recorded by name (UserAccountService).
     */
    protected function notAudited(): array
    {
        return ['last_login_at', 'must_change_password'];
    }

    protected $fillable = [
        'name',
        'email',
        'phone',
        'password',
        'role',
        'is_active',
        'avatar_path',
        'must_change_password',
        'last_login_at',
    ];

    protected $hidden = [
        'password',
        'remember_token',
    ];

    protected function casts(): array
    {
        return [
            // 'role' is a plain string key referencing roles.key (dynamic RBAC).
            'is_active'            => 'boolean',
            'must_change_password' => 'boolean',
            'last_login_at'        => 'datetime',
            'password'             => 'hashed',
        ];
    }

    /**
     * `role` stores a plain role key (roles.key). This setter also accepts a
     * UserRole enum for backward compatibility with existing callers/seeders
     * that pass the enum, normalising it to its string value.
     */
    protected function role(): Attribute
    {
        return Attribute::make(
            set: fn ($value) => $value instanceof \BackedEnum ? $value->value : $value,
        );
    }

    /** The Arabic reset e-mail, linking to the staff form (PLT-01). */
    public function sendPasswordResetNotification(#[\SensitiveParameter] $token): void
    {
        $this->notify(new ResetPasswordNotification($token));
    }

    public function cases(): HasMany
    {
        return $this->hasMany(LegalCase::class, 'lawyer_id');
    }

    public function hearings(): HasMany
    {
        return $this->hasMany(Hearing::class, 'lawyer_id');
    }

    public function notes(): HasMany
    {
        return $this->hasMany(CaseNote::class);
    }

    public function assignedTasks(): HasMany
    {
        return $this->hasMany(Task::class, 'assigned_to');
    }

    public function createdTasks(): HasMany
    {
        return $this->hasMany(Task::class, 'created_by');
    }

    public function notificationPreferences(): HasOne
    {
        return $this->hasOne(NotificationPreference::class);
    }

    /**
     * Active staff who hold a permission — the "who should be notified about X"
     * question, answered from permissions rather than role names so it stays
     * correct as admins create their own roles.
     *
     * Deliberately NOT cached. The production cache store is `database`, so a
     * cache hit is itself a SELECT against the `cache` table — the same cost as
     * this lookup against a ten-row `roles` table. A cache would buy nothing
     * while adding an invalidation surface on which a MISS is a privilege bug,
     * and the main callers are queued listeners running inside long-lived queue
     * workers, where any in-process memo is stale for the worker's whole life.
     *
     * If this ever moves to Redis and profiling shows a need: cache the WHOLE
     * inverted index under ONE key so invalidation is a single Cache::forget.
     * Never per-permission keys — with no tag support they cannot be enumerated
     * safely, and Cache::increment() returns false for a missing key on the
     * database store, so a generation counter silently stops bumping after any
     * cache:clear.
     *
     * @param  bool  $includeSuper  include super roles, which hold everything implicitly
     */
    public function scopeWithPermission($query, string $permission, bool $includeSuper = false)
    {
        return $query
            ->where('is_active', true)
            ->whereIn('role', function ($q) use ($permission, $includeSuper) {
                $q->select('roles.key')
                    ->from('roles')
                    ->leftJoin('role_permission', 'role_permission.role_id', '=', 'roles.id')
                    ->leftJoin('permissions', 'permissions.id', '=', 'role_permission.permission_id')
                    ->where(function ($w) use ($permission, $includeSuper) {
                        $w->where('permissions.key', $permission);

                        if ($includeSuper) {
                            $w->orWhere('roles.is_super', true);
                        }
                    });
            });
    }

    /**
     * Active staff who operate the financial workflow — any role that explicitly
     * holds receipt-registration. The technical super role (system_admin) is
     * intentionally EXCLUDED: it can do everything, but should not be flooded
     * with operational finance notifications.
     */
    public function scopeFinanceStaff($query)
    {
        return $query->withPermission('finance.invoices.registerReceipt');
    }
}
