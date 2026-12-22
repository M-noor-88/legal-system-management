<?php

namespace App\Http\Controllers;

use App\Models\Permission;
use App\Models\Role;
use App\Support\Audit\AuditEvent;
use App\Support\Features;
use App\Models\User;
use App\Support\Rbac\PermissionCatalog;
use App\Support\Rbac\RoleGrants;
use Illuminate\Validation\ValidationException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\Response as HttpResponse;

/**
 * Management of dynamic roles and their permission grants. Every action is
 * gated by the `permission:roles.manage` route middleware — there is no policy
 * on Role. The rules enforced here are about the DATA: a role's key is
 * immutable, a system role cannot be deleted, a role still assigned to users
 * cannot be deleted, and the super role's grants are always "everything".
 *
 * Every change is a named event in the audit trail (R1, PLT-07): who created,
 * re-composed or deleted which role, and which grants came and went.
 */
class RoleController extends Controller
{
    public function index(): Response
    {
        $roles = Role::query()
            ->withCount(['permissions', 'users'])
            ->orderBy('sort_order')->orderBy('label')
            ->get(['id', 'key', 'label', 'description', 'is_system', 'is_super', 'sort_order'])
            ->map(fn (Role $r) => [
                'id'                => $r->id,
                'key'               => $r->key,
                'label'             => $r->label,
                'description'       => $r->description,
                'is_system'         => $r->is_system,
                'is_super'          => $r->is_super,
                'permissions_count' => $r->permissions_count,
                'users_count'       => $r->users_count,
                // The same two refusals destroy() enforces — so the button can
                // say why instead of failing after the click.
                'deletable'         => ! $r->is_system && $r->users_count === 0,
            ]);

        return Inertia::render('Settings/Roles/Index', [
            'roles'           => $roles,
            'permissionCount' => count(Features::visiblePermissions()),
        ]);
    }

    public function create(): Response
    {
        return Inertia::render('Settings/Roles/Create', [
            'catalog'   => $this->catalog(),
            // «ابدأ من دور قائم»: every non-super role and what it grants. The
            // super role holds everything implicitly, so copying its (empty)
            // grant list would produce a role that can do nothing.
            'templates' => Role::query()
                ->where('is_super', false)
                ->with('permissions:id,key')
                ->orderBy('sort_order')->orderBy('label')
                ->get()
                ->map(fn (Role $r) => [
                    'id'     => $r->id,
                    'label'  => $r->label,
                    'grants' => $this->visibleGrants($r),
                ])
                ->values(),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'key'           => ['required', 'string', 'max:50', 'regex:/^[a-z][a-z0-9_]*$/', 'unique:roles,key'],
            'label'         => ['required', 'string', 'max:100'],
            'description'   => ['nullable', 'string', 'max:255'],
            'permissions'   => ['array'],
            'permissions.*' => ['in:all,own'],
        ]);

        $this->assertWithinCeiling($request->user(), $data['permissions'] ?? []);

        $role = DB::transaction(function () use ($data, $request) {
            $role = Role::create([
                'key'         => $data['key'],
                'label'       => $data['label'],
                'description' => $data['description'] ?? null,
                'is_system'   => false,
                'is_super'    => false,
                'sort_order'  => (int) (Role::max('sort_order') ?? 0) + 1,
            ]);

            $this->syncPermissions($role, $data['permissions'] ?? []);

            AuditEvent::record($role, 'role_created', $request->user(), [
                'key'   => $role->key,
                'added' => array_keys($this->grantsOf($role)),
            ]);

            return $role;
        });

        Role::flushPermissionCache($role->key);

        return redirect()->route('roles.index')
            ->with('success', "تم إنشاء الدور {$role->label} بنجاح");
    }

    public function edit(Request $request, Role $role): Response
    {
        $this->assertMayTouch($request->user(), $role);

        $role->load('permissions:id,key');

        return Inertia::render('Settings/Roles/Edit', [
            'role' => [
                'id'          => $role->id,
                'key'         => $role->key,
                'label'       => $role->label,
                'description' => $role->description,
                'is_system'   => $role->is_system,
                'is_super'    => $role->is_super,
                // current grants as { permissionKey: scope }
                'grants'      => $role->permissions->mapWithKeys(fn ($p) => [$p->key => $p->pivot->scope])->all(),
                // «يؤثر الحفظ على N حساب» — every account on the role, active
                // or not: a switched-off account switched back on gets the new map.
                'users_count' => $role->users()->count(),
            ],
            'catalog' => $this->catalog(),
        ]);
    }

    public function update(Request $request, Role $role): RedirectResponse
    {
        $data = $request->validate([
            'label'         => ['required', 'string', 'max:100'],
            'description'   => ['nullable', 'string', 'max:255'],
            'permissions'   => ['array'],
            'permissions.*' => ['in:all,own'],
        ]);

        $this->assertMayTouch($request->user(), $role);
        $this->assertWithinCeiling($request->user(), $data['permissions'] ?? []);

        DB::transaction(function () use ($role, $data, $request) {
            $before = $this->grantsOf($role);
            $label  = $role->label;

            // Key is immutable; label/description are always editable.
            $role->update([
                'label'       => $data['label'],
                'description' => $data['description'] ?? null,
            ]);

            // The super role implicitly holds everything — its matrix is fixed.
            if (! $role->is_super) {
                $this->syncPermissions($role, $data['permissions'] ?? []);
            }

            $after = $this->grantsOf($role->fresh());
            $diff  = array_filter([
                'label'   => $label !== $role->label ? ['from' => $label, 'to' => $role->label] : null,
                'added'   => array_values(array_keys(array_diff_key($after, $before))),
                'removed' => array_values(array_keys(array_diff_key($before, $after))),
                'scoped'  => array_values(array_keys(array_filter(
                    array_intersect_key($after, $before),
                    fn (string $scope, string $key) => $before[$key] !== $scope,
                    ARRAY_FILTER_USE_BOTH,
                ))),
            ]);

            // A save that changed nothing is not an event.
            if ($diff !== []) {
                AuditEvent::record($role, 'role_updated', $request->user(), ['key' => $role->key, ...$diff]);
            }
        });

        Role::flushPermissionCache($role->key);

        return redirect()->route('roles.index')
            ->with('success', 'تم تحديث الدور');
    }

    public function destroy(Request $request, Role $role): RedirectResponse
    {
        $this->assertMayTouch($request->user(), $role);

        abort_if($role->is_system, HttpResponse::HTTP_UNPROCESSABLE_ENTITY, 'لا يمكن حذف دور نظامي.');

        $assigned = $role->users()->count();
        abort_if(
            $assigned > 0,
            HttpResponse::HTTP_UNPROCESSABLE_ENTITY,
            "لا يمكن حذف دور مُسنَد إلى {$assigned} مستخدم — أعد إسنادهم أولاً.",
        );

        $key = $role->key;

        DB::transaction(function () use ($role, $request) {
            // Recorded before the row goes, with what it granted: the event is
            // all that will be left of the role.
            AuditEvent::record($role, 'role_deleted', $request->user(), [
                'key'     => $role->key,
                'label'   => $role->label,
                'removed' => array_keys($this->grantsOf($role)),
            ]);

            $role->delete();
        });

        Role::flushPermissionCache($key);

        return redirect()->route('roles.index')->with('success', 'تم حذف الدور');
    }

    /**
     * The ceiling on managing roles: `roles.manage` is not a way to GAIN
     * power. A super account is unaffected. Anyone else may not touch the role
     * they hold themselves, a super role, or a role stronger than their own
     * (the same measure RoleGrants applies to handing a role out).
     */
    private function assertMayTouch(User $actor, Role $role): void
    {
        if ($actor->isSuperAdmin()) {
            return;
        }

        abort_if($actor->role === $role->key, HttpResponse::HTTP_FORBIDDEN, 'لا يمكنك تعديل الدور الذي تحمله أنت أو حذفه.');
        abort_if((bool) $role->is_super, HttpResponse::HTTP_FORBIDDEN, 'لا يُدار هذا الدور إلا من حساب بصلاحية كاملة.');
        abort_unless(
            RoleGrants::canGrant($actor, $role->key),
            HttpResponse::HTTP_FORBIDDEN,
            'هذا الدور يمنح صلاحيات لا تملكها، فلا يمكنك إدارته.',
        );
    }

    /**
     * Every submitted grant must be one the actor holds, at a scope no wider
     * than their own (`own` never grants `all`).
     *
     * @param  array<string,string>  $grants
     */
    private function assertWithinCeiling(User $actor, array $grants): void
    {
        if (! RoleGrants::canCompose($actor, $this->normaliseGrants($grants))) {
            throw ValidationException::withMessages([
                'permissions' => 'لا يمكنك منح صلاحية لا تملكها، أو بنطاق أوسع من نطاقك.',
            ]);
        }
    }

    /**
     * A submitted { key: scope } map reduced to known permissions, the scope
     * normalised to the permission's capability (non-scoped ⇒ 'all') — the
     * same reduction syncPermissions() applies.
     *
     * @param  array<string,string>  $grants
     * @return array<string,string>
     */
    private function normaliseGrants(array $grants): array
    {
        $scopedFlag = Permission::pluck('is_scoped', 'key');
        $out        = [];

        foreach ($grants as $key => $scope) {
            if (! $scopedFlag->has($key)) {
                continue;
            }
            $out[$key] = ((bool) $scopedFlag[$key] && $scope === 'own') ? 'own' : 'all';
        }

        return $out;
    }

    /**
     * Sync a role's permission grants from a { permissionKey: scope } map,
     * ignoring any key not in the catalogue and normalising the scope to the
     * permission's capability (non-scoped permissions are always 'all').
     *
     * The submitted scope is respected for every role — there is no role whose
     * scopes the server overrides by its key (R1 decision; the matrix shows the
     * scope toggle wherever the permission is scoped).
     *
     * @param  array<string,string>  $grants
     */
    private function syncPermissions(Role $role, array $grants): void
    {
        // One query, not two.
        $permissions = Permission::get(['id', 'key', 'is_scoped']);
        $ids         = $permissions->pluck('id', 'key');       // key => id
        $scopedFlag  = $permissions->pluck('is_scoped', 'key'); // key => bool

        $pivot = [];
        foreach ($grants as $key => $scope) {
            if (! isset($ids[$key])) {
                continue; // unknown permission — ignore
            }
            $scoped = (bool) $scopedFlag[$key];

            $pivot[$ids[$key]] = ['scope' => ($scoped && $scope === 'own') ? 'own' : 'all'];
        }

        // sync() is correct here — unlike the installer, this matrix submits the
        // COMPLETE desired state, so detaching is the admin's intent.
        //
        // But the matrix is rendered from the catalogue while the sync runs
        // against the permissions TABLE. A permission whose row still exists but
        // which cannot be rendered is therefore absent from the submission, and
        // would be silently stripped the next time the admin saves any unrelated
        // field. Carry those grants across untouched.
        //
        // 🔴 This MUST read the same set catalog() renders — Features::
        // visiblePermissions(), not PermissionCatalog::keys(). A module switched
        // off for this deployment is hidden from the matrix, so its keys arrive
        // here unsubmitted; measured against the full catalogue they would look
        // like deliberate unticks, and the first save of any role would wipe
        // every grant of a module the office may buy back next month.
        $rendered = array_flip(array_column(Features::visiblePermissions(), 'key'));
        foreach ($role->permissions as $p) {
            if (! isset($rendered[$p->key])) {
                $pivot[$p->id] ??= ['scope' => $p->pivot->scope];
            }
        }

        $role->permissions()->sync($pivot);
    }

    /** @return array<string, string> the role's stored grants, key => scope */
    private function grantsOf(Role $role): array
    {
        return $role->permissions()->get(['permissions.key'])
            ->mapWithKeys(fn ($p) => [$p->key => $p->pivot->scope])
            ->all();
    }

    /**
     * A role's grants limited to what the matrix renders — a template must not
     * carry a hidden module's keys into a new role the admin cannot see.
     *
     * @return array<string, string>
     */
    private function visibleGrants(Role $role): array
    {
        $rendered = array_flip(array_column(Features::visiblePermissions(), 'key'));

        return $role->permissions
            ->filter(fn ($p) => isset($rendered[$p->key]))
            ->mapWithKeys(fn ($p) => [$p->key => $p->pivot->scope])
            ->all();
    }

    /**
     * The grouped permission catalogue for the matrix UI, minus the modules
     * this deployment did not buy. Kept in step with syncPermissions() above.
     */
    private function catalog(): array
    {
        $groupLabels = PermissionCatalog::groupLabels();
        $grouped = [];

        foreach (Features::visiblePermissions() as $p) {
            $grouped[$p['group']] ??= [
                'group' => $p['group'],
                'label' => $groupLabels[$p['group']] ?? $p['group'],
                'items' => [],
            ];
            $grouped[$p['group']]['items'][] = [
                'key'    => $p['key'],
                'label'  => $p['label'],
                'scoped' => $p['scoped'],
            ];
        }

        return array_values($grouped);
    }
}
