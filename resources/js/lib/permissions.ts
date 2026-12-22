import { usePage } from '@inertiajs/react'
import { useFeatures } from '@/lib/features'
import type { PageProps } from '@/types/inertia'

export type PermissionScope = 'all' | 'own'
export type PermissionMap = Record<string, PermissionScope>

/**
 * Frontend view of the current user's permissions, shared from the server via
 * `auth.user.permissions` / `auth.user.is_super`. This gates nav items and UI
 * affordances only — the backend (policies + middleware) remains authoritative.
 *
 * A permission of a module this deployment did not buy is held by nobody, and
 * the check runs BEFORE `isSuper` — which grants every key it is asked about,
 * so without it system_admin would be the one account still seeing the module.
 * Mirrors HasPermissions on the server, which does the same in the same order.
 */
export function usePermissions() {
  const auth = usePage<PageProps>().props.auth
  const { permissionEnabled } = useFeatures()
  const permissions = (auth.user?.permissions ?? {}) as PermissionMap
  const isSuper = auth.user?.is_super ?? false

  const can = (key: string): boolean =>
    permissionEnabled(key) && (isSuper || key in permissions)

  const scope = (key: string): PermissionScope | null =>
    !permissionEnabled(key) ? null : isSuper ? 'all' : (permissions[key] ?? null)

  return { can, scope, isSuper, permissions }
}
