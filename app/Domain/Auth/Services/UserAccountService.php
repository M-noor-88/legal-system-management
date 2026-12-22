<?php

namespace App\Domain\Auth\Services;

use App\Models\Role;
use App\Models\User;
use App\Support\Audit\AuditEvent;
use App\Support\Concurrency\Locks;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * The one write point for a staff account (roadmap §2, principle 1).
 *
 * WHO may do something is the policy's question (UserPolicy + RoleGrants) and
 * is answered before a call reaches here. What this class guarantees is what
 * must hold whoever calls it — a controller today, a console command or the
 * custody hand-over of R7 tomorrow:
 *
 *  · at least one active super account always remains;
 *  · a deactivated account, and one whose password or e-mail changed, keeps
 *    no session and no "remember me" (SEC-03, SEC-25);
 *  · a password set by somebody other than its owner must be changed at the
 *    owner's next sign-in;
 *  · role changes, (de)activations and password events are named events in
 *    the audit trail, with their actor — and never with the password.
 */
final class UserAccountService
{
    public function __construct(private readonly DeviceSessionService $sessions) {}

    /**
     * @param  array{name: string, email: string, role: string, password: string, is_active?: bool}  $data
     */
    public function create(array $data, ?User $actor): User
    {
        return DB::transaction(fn () => User::create([
            'name'      => $data['name'],
            'email'     => $data['email'],
            'role'      => $data['role'],
            'password'  => $data['password'],
            'is_active' => $data['is_active'] ?? true,
            // Whoever typed it knows it — the owner replaces it at first sign-in.
            'must_change_password' => true,
        ]));
    }

    /**
     * Apply any of: name, email, role, password (blank = keep), is_active.
     *
     * @param  array<string, mixed>  $changes
     */
    public function update(User $target, array $changes, ?User $actor): User
    {
        return DB::transaction(function () use ($target, $changes, $actor) {
            // Both of these can remove a super account from the active set, so
            // the active super rows are locked FIRST, in id order, for every
            // such call. Locking the target first and the others second would
            // let two administrators switching each other off deadlock.
            $guarded = array_key_exists('role', $changes) || array_key_exists('is_active', $changes);
            $activeSupers = $guarded ? $this->lockActiveSupers() : collect();

            $user   = Locks::fresh($target);
            $events = [];

            if (isset($changes['name'])) {
                $user->name = $changes['name'];
            }

            if (array_key_exists('phone', $changes)) {
                $user->phone = filled($changes['phone']) ? $changes['phone'] : null;
            }

            $emailChanged = isset($changes['email']) && $changes['email'] !== $user->email;
            if ($emailChanged) {
                $user->email = $changes['email'];
            }

            if (isset($changes['role']) && $changes['role'] !== $user->role) {
                if (! Role::effectiveMap($changes['role'])['super']) {
                    $this->assertAnotherActiveSuper($user, $activeSupers, 'role');
                }

                $events[] = ['role_assigned', ['from' => $user->role, 'to' => $changes['role']]];
                $user->role = $changes['role'];
            }

            $deactivated = false;
            if (array_key_exists('is_active', $changes) && (bool) $changes['is_active'] !== $user->is_active) {
                $deactivated = ! $changes['is_active'];

                if ($deactivated) {
                    $this->assertAnotherActiveSuper($user, $activeSupers, 'is_active');
                }

                $events[] = [$deactivated ? 'deactivated' : 'activated', []];
                $user->is_active = (bool) $changes['is_active'];
            }

            $passwordSet = filled($changes['password'] ?? null);
            if ($passwordSet) {
                $user->password = $changes['password'];
                $user->must_change_password = $actor === null || ! $actor->is($user);
                $events[] = ['password_set', []];
            }

            $user->save();

            foreach ($events as [$event, $properties]) {
                AuditEvent::record($user, $event, $actor, $properties);
            }

            // Every device out, "remember me" included: a switched-off account
            // must not stay in, and a credential that changed must not keep
            // working anywhere it was used before.
            if ($deactivated || $passwordSet || $emailChanged) {
                $this->sessions->revokeAll($user);
            }

            $user->forgetPermissionMemo();

            return $user;
        });
    }

    public function setActive(User $target, bool $active, ?User $actor): User
    {
        return $this->update($target, ['is_active' => $active], $actor);
    }

    /**
     * The owner chose a new password from «حسابي», having proved the current
     * one. Every OTHER device signs in again; the one that made the change
     * keeps its session. "Remember me" is cycled on all of them — the token
     * is one per account.
     */
    public function changeOwnPassword(User $user, #[\SensitiveParameter] string $password, ?string $keepSessionId): User
    {
        return $this->replacePassword($user, $password, 'password_changed', $keepSessionId);
    }

    /** The owner proved the mailbox with a reset link: every device signs in again. */
    public function resetPassword(User $user, #[\SensitiveParameter] string $password): User
    {
        return $this->replacePassword($user, $password, 'password_reset', null);
    }

    /**
     * A password the owner chose: it lowers the forced-change flag — the one
     * path that does, since a password somebody else set always raises it.
     */
    private function replacePassword(User $target, string $password, string $event, ?string $keepSessionId): User
    {
        return DB::transaction(function () use ($target, $password, $event, $keepSessionId) {
            $user = Locks::fresh($target);

            $user->password             = $password;
            $user->must_change_password = false;
            $user->save();

            AuditEvent::record($user, $event, $user);

            $this->sessions->revokeAll($user, $keepSessionId);

            return $user;
        });
    }

    /** @return Collection<int, string> ids of the active super accounts, locked */
    private function lockActiveSupers(): Collection
    {
        return User::query()
            ->whereIn('role', Role::query()->where('is_super', true)->select('key'))
            ->where('is_active', true)
            ->orderBy('id')
            ->lockForUpdate()
            ->pluck('id');
    }

    /** @param Collection<int, string> $activeSupers */
    private function assertAnotherActiveSuper(User $user, Collection $activeSupers, string $field): void
    {
        if ($activeSupers->contains($user->id) && $activeSupers->count() <= 1) {
            throw ValidationException::withMessages([
                $field => 'لا يمكن ذلك: هذا آخر حساب نشط بصلاحيات كاملة في النظام. فعّل حساباً آخر بهذه الصلاحيات أولاً.',
            ]);
        }
    }
}
