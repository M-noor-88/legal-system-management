import { usePage } from '@inertiajs/react'
import type { PageProps } from '@/types/inertia'

/**
 * Which sellable modules this deployment has, shared from the server via
 * `features` (see App\Support\Features). Used to hide what permissions cannot:
 * the client portal has no permission system, and a few staff surfaces link to
 * a module without gating on it.
 */

/**
 * Permission-key prefix => the module that owns it.
 *
 * Deliberately duplicated from the server's Features::REGISTRY rather than
 * shipping all 17 keys on every response for a one-line lookup. The duplication
 * is held honest by FeatureRegistryTest, which asserts every key in a module's
 * permission group actually starts with the prefix named here.
 */
const FEATURE_BY_PERMISSION_PREFIX: Record<string, string> = {
  'advisory.': 'advisory',
}

export function useFeatures() {
  const features = usePage<PageProps>().props.features ?? {}

  /** Unknown modules default to on — an older server simply shares nothing. */
  const enabled = (feature: string): boolean => features[feature] !== false

  /** False when this permission belongs to a module this deployment lacks. */
  const permissionEnabled = (key: string): boolean => {
    for (const prefix in FEATURE_BY_PERMISSION_PREFIX) {
      if (key.startsWith(prefix)) {
        return enabled(FEATURE_BY_PERMISSION_PREFIX[prefix])
      }
    }

    return true
  }

  return { enabled, permissionEnabled, features }
}
