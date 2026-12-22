<?php

namespace App\Http\Controllers;

use App\Domain\Auth\Queries\OpenCustody;
use App\Domain\Auth\Services\DeviceSessionService;
use App\Domain\Auth\Services\UserAccountService;
use App\Models\Role;
use App\Models\User;
use App\Support\Database\Search;
use App\Support\Http\ListFilters;
use App\Support\Rbac\RoleGrants;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use App\Support\Auth\EmailAddress;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class UserController extends Controller
{
    private const CUSTODY_REFUSAL = 'لهذا المستخدم عهدة مفتوحة (قضايا أو جلسات أو مهام). راجعها في ملفه، ثم أكّد التعطيل صراحةً.';

    public function index(Request $request): Response
    {
        $this->authorize('viewAny', User::class);

        $users = User::query()
            // One grouped condition (DATA-08): ungrouped, the OR dropped the
            // role and active filters. `?search[]=` used to be a 500.
            ->when(ListFilters::text($request->query('search')), fn ($q, $s) => Search::any($q, ['name', 'email'], $s))
            ->when(ListFilters::text($request->query('role'), 50), fn ($q, $r) => $q->where('role', $r))
            ->when(
                $request->filled('is_active'),
                fn ($q) => $q->where('is_active', $request->boolean('is_active'))
            )
            ->orderBy('name')
            ->paginate(20)
            ->withQueryString();

        $roles = Role::orderBy('sort_order')->orderBy('label')->get(['key', 'label', 'is_super']);
        $byKey = $roles->keyBy('key');

        // A shaped row (principle 9): the role's display name and its "super"
        // mark come from the roles table, so the page never maps a role KEY to
        // a label or a colour of its own.
        $users->through(fn (User $u) => $this->row($u, $byKey->get($u->role)));

        return Inertia::render('Users/Index', [
            'users'     => $users,
            'filters'   => [
                'search'    => ListFilters::text($request->query('search')),
                'role'      => ListFilters::text($request->query('role'), 50),
                'is_active' => ListFilters::oneOf($request->query('is_active'), ['0', '1']),
            ],
            // The filter lists every role — filtering is not granting.
            'roles'     => $roles->map(fn (Role $r) => ['value' => $r->key, 'name' => $r->label])->all(),
            'canCreate' => Gate::allows('create', User::class),
        ]);
    }

    public function create(Request $request): Response
    {
        $this->authorize('create', User::class);

        return Inertia::render('Users/Create', [
            'roles' => $this->roleOptions($request->user()),
        ]);
    }

    public function store(Request $request, UserAccountService $accounts): RedirectResponse
    {
        $this->authorize('create', User::class);

        EmailAddress::normaliseRequest($request);

        $data = $request->validate([
            'name'      => ['required', 'string', 'max:150'],
            'email'     => ['required', 'email', 'max:150', 'unique:users,email'],
            // Only a role the actor could hand out of their own hand (SEC-02).
            'role'      => ['required', 'string', Rule::in($this->grantableKeys($request->user()))],
            'password'  => ['required', 'string', Password::defaults(), 'confirmed'],
            'is_active' => ['boolean'],
        ]);

        // `must_change_password` is not read from the form: a password somebody
        // else chose is always replaced at first sign-in (UserAccountService).
        $user = $accounts->create($data, $request->user());

        return redirect()->route('users.show', $user)
            ->with('success', "تم إضافة المستخدم {$user->name} بنجاح");
    }

    public function show(Request $request, User $user, DeviceSessionService $sessions): Response
    {
        $this->authorize('view', $user);

        $user->loadCount(['cases', 'assignedTasks']);

        $viewer            = $request->user();
        $canToggle         = Gate::allows('toggleActive', $user);
        $canManageSessions = Gate::allows('manageSessions', $user);

        $props = [
            'user' => [
                ...$this->row($user, Role::where('key', $user->role)->first(['key', 'label', 'is_super'])),
                'phone'                => $user->phone,
                'must_change_password' => (bool) $user->must_change_password,
                'created_at'           => $user->created_at?->toISOString(),
                'cases_count'          => $user->cases_count,
                'assigned_tasks_count' => $user->assigned_tasks_count,
            ],
            'self'              => $viewer->is($user),
            'canEdit'           => Gate::allows('update', $user),
            'canToggle'         => $canToggle,
            'canManageSessions' => $canManageSessions,
        ];

        // What the account still holds (PLT-16 a) — for whoever may switch it
        // on or off, and on a switched-off account too: what it left behind
        // stays visible until somebody takes it over.
        if ($canToggle) {
            $props['custody'] = Inertia::defer(fn () => OpenCustody::for($user, $viewer));
        }

        // IP addresses and device fingerprints: only for a holder of the
        // permission that can act on them, and off the first paint (SEC-06) —
        // the way the client file already ships them.
        if ($canManageSessions) {
            $currentId = $request->session()->getId();
            $props['sessions'] = Inertia::defer(fn () => $sessions->forOwner($user, $currentId));
        }

        return Inertia::render('Users/Show', $props);
    }

    public function edit(Request $request, User $user): Response
    {
        $this->authorize('update', $user);

        $actor = $request->user();

        return Inertia::render('Users/Edit', [
            'user'  => [
                'id'        => $user->id,
                'name'      => $user->name,
                'email'     => $user->email,
                'role'      => $user->role,
                'is_active' => $user->is_active,
            ],
            // The current role stays selectable even when the actor could not
            // grant it — keeping it means "unchanged" (see update()).
            'roles' => $this->roleOptions($actor, $user->role),
            // On one's own account these are false: role and activation are
            // somebody else's to change, the password is changed on «حسابي».
            'self'  => $actor->is($user),
            'can'   => [
                'assignRole'   => Gate::allows('assignRole', $user),
                'setPassword'  => Gate::allows('setPassword', $user),
                'toggleActive' => Gate::allows('toggleActive', $user),
            ],
        ]);
    }

    public function update(Request $request, User $user, UserAccountService $accounts): RedirectResponse
    {
        $this->authorize('update', $user);

        $actor = $request->user();

        EmailAddress::normaliseRequest($request);

        $data = $request->validate([
            'name'      => ['required', 'string', 'max:150'],
            'email'     => ['required', 'email', 'max:150', Rule::unique('users')->ignore($user->id)],
            // The current role is always a valid answer — it means "unchanged".
            'role'      => ['required', 'string', Rule::in([...$this->grantableKeys($actor), $user->role])],
            'password'  => ['nullable', 'string', Password::defaults(), 'confirmed'],
            'is_active' => ['boolean'],
        ]);

        $own     = $actor->is($user);
        $changes = ['name' => $data['name'], 'email' => $data['email']];

        // Each sensitive field is its own ability. On one's own account the
        // refusal is a reason under the field; on another's it is a 403.
        if ($data['role'] !== $user->role) {
            $own ? $this->refuse('role', 'لا يمكنك تغيير دورك بنفسك.') : $this->authorize('assignRole', $user);
            $changes['role'] = $data['role'];
        }

        if (array_key_exists('is_active', $data) && (bool) $data['is_active'] !== $user->is_active) {
            $own ? $this->refuse('is_active', 'لا يمكنك تعطيل حسابك بنفسك.') : $this->authorize('toggleActive', $user);

            // The same rule as the button: switching off a holder of open work
            // is said out loud, never done as a side effect of saving a form.
            if (! $data['is_active'] && ! $request->boolean('acknowledge_custody') && ! OpenCustody::isEmpty($user, $actor)) {
                $this->refuse('is_active', self::CUSTODY_REFUSAL);
            }

            $changes['is_active'] = (bool) $data['is_active'];
        }

        if (filled($data['password'] ?? null)) {
            $own
                ? $this->refuse('password', 'غيّر كلمة مرورك من صفحة «حسابي»، بإدخال كلمة المرور الحالية.')
                : $this->authorize('setPassword', $user);
            $changes['password'] = $data['password'];
        }

        $accounts->update($user, $changes, $actor);

        return redirect()->route('users.show', $user)
            ->with('success', 'تم تحديث بيانات المستخدم');
    }

    public function toggleActive(Request $request, User $user, UserAccountService $accounts): RedirectResponse
    {
        $this->authorize('toggleActive', $user);

        // Switching OFF someone who still holds work needs the explicit
        // acknowledgement the dialog asks for (PLT-16 a). Switching on never does.
        if ($user->is_active && ! $request->boolean('acknowledge_custody') && ! OpenCustody::isEmpty($user, $request->user())) {
            abort(422, self::CUSTODY_REFUSAL);
        }

        try {
            $user = $accounts->setActive($user, ! $user->is_active, $request->user());
        } catch (ValidationException $e) {
            // A button, not a form: there is no field to show the reason under,
            // so it goes through the 422 handler and comes back as a toast.
            abort(422, (string) collect($e->errors())->flatten()->first());
        }

        $label = $user->is_active ? 'تفعيل' : 'تعطيل';

        return back()->with('success', "تم {$label} حساب {$user->name}");
    }

    /** The roles a user form may offer: only those the actor may grant (SEC-02). */
    private function roleOptions(User $actor, ?string $current = null): array
    {
        $grantable = RoleGrants::grantableBy($actor);

        if ($current !== null && ! $grantable->contains('key', $current)) {
            $grantable = $grantable->push(Role::where('key', $current)->firstOrFail());
        }

        return $grantable
            ->map(fn (Role $r) => ['value' => $r->key, 'name' => $r->label])
            ->values()
            ->all();
    }

    /**
     * One account as the user screens show it — never the model itself.
     *
     * @return array<string, mixed>
     */
    private function row(User $user, ?Role $role): array
    {
        return [
            'id'            => $user->id,
            'name'          => $user->name,
            'email'         => $user->email,
            'role'          => $user->role,
            'role_label'    => $role?->label ?? $user->role,
            'role_is_super' => (bool) $role?->is_super,
            'is_active'     => (bool) $user->is_active,
            'last_login_at' => $user->last_login_at?->toISOString(),
        ];
    }

    /** @return list<string> */
    private function grantableKeys(User $actor): array
    {
        return RoleGrants::grantableBy($actor)->pluck('key')->all();
    }

    private function refuse(string $field, string $message): never
    {
        throw ValidationException::withMessages([$field => $message]);
    }
}
