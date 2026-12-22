<?php

namespace App\Http\Middleware;

use App\Models\Lookup;
use App\Support\Features;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    protected $rootView = 'app';

    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    public function share(Request $request): array
    {
        // Each area names its own identity, and ONLY its own (SEC-28). Asking
        // the staff guard first everywhere meant a staff member remembered on
        // the same browser was handed to every portal page as `auth.user`,
        // with `auth.client` left empty and the badge counting the wrong bell.
        $portal = $request->routeIs('portal.*');
        $user   = $portal ? null : $request->user('web');
        $client = $portal ? $request->user('client') : null;

        // Notifications/flash come from whichever identity owns the request.
        $notifiable = $user ?? $client;

        return [
            ...parent::share($request),
            'auth' => [
                'user' => $user ? [
                    'id'          => $user->id,
                    'name'        => $user->name,
                    'email'       => $user->email,
                    'role'        => $user->role,
                    // From the cached role map — an admin-created role shows its
                    // own name in the header instead of its raw key.
                    'role_label'  => $user->roleLabel(),
                    'is_active'   => $user->is_active,
                    // RBAC: the user's permission map (key => scope) + super flag,
                    // used by the frontend to gate nav/actions. Server stays authoritative.
                    'permissions' => $user->permissionsMap()['perms'],
                    'is_super'    => $user->isSuperAdmin(),
                ] : null,
                'client' => $client ? [
                    'id'    => $client->id,
                    'name'  => $client->name,
                    'email' => $client->email,
                ] : null,
            ],
            'flash' => [
                'success' => fn () => $request->session()->get('success'),
                'error'   => fn () => $request->session()->get('error'),
            ],
            // Which sellable modules this deployment has (see App\Support\Features).
            // A plain array, not a closure: it is a config read, and the portal —
            // which has no permission system to hang a condition on — needs it in
            // the first painted frame to decide whether its nav shows the advisory
            // items at all. Consumed by lib/features.ts.
            'features' => Features::map(),

            // Admin-editable master data (case types, …) → group => [{value,label,color}].
            // Cached; consumed by useLookup() for both dropdowns and display labels.
            //
            // Filtered on the way OUT of the cache, never inside Lookup::grouped():
            // that cache is rememberForever, so a filtered value baked into it
            // would outlive the flag that produced it.
            'lookups' => fn () => Features::filterLookups(Lookup::grouped()),

            // ⭐ The badge number, and ONLY the number.
            //
            // The notification LIST used to be shared here too — ten rows on every
            // Inertia response, for a dropdown that is opened a few times a day. It
            // now loads from /notifications when the bell is opened.
            //
            // Two things this fixes beyond the wasted query: the badge used to be
            // recomputed on the client from those ten rows, so a user with 25 unread
            // saw "10" until the first poll landed; and because the list arrived as a
            // prop the staff bell never refreshed it after the first mount.
            //
            // A closure here is NOT lazy — Inertia resolves it on every response.
            // That is correct for this one: it is a single indexed COUNT, and the
            // badge must be right in the first painted frame. It also means an
            // actively browsing user never needs to poll at all, because every
            // navigation hands them a fresh number for free.
            'unreadCount' => fn () => $notifiable ? $notifiable->unreadNotifications()->count() : 0,
        ];
    }
}
