import { notify } from '@/lib/notify'

/**
 * `onError` handler for Inertia mutations that carry no form of their own —
 * completing a task, deleting a record, revoking a session.
 *
 * Without one, a rejected mutation is silent: the row simply doesn't change and
 * the operator assumes it worked. Prefer the server's own message; fall back to
 * a generic line only when the response carried none.
 */
export function reportError(errors: Record<string, string>): void {
  const first = Object.values(errors).find(Boolean)
  notify.error(first ?? 'تعذّر تنفيذ العملية. حدّث الصفحة وحاول مرة أخرى.')
}
