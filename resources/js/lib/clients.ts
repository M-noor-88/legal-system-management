import { T } from '@/Components/shared/DetailKit'

/**
 * `clients.status` is a fixed ClientStatus enum — it has no lookup group, and
 * the controller validates `in:active,inactive,suspended`. So these three are
 * code-owned, and this is the one place that maps them to a label + tone.
 * Both the index table and the client profile read from here.
 */
export const CLIENT_STATUS: Record<string, { label: string; tone: string }> = {
  active:    { label: 'نشط',     tone: T.success },
  inactive:  { label: 'غير نشط', tone: T.neutral },
  suspended: { label: 'موقوف',   tone: T.warning },
}

/** Ordered options for the status filter / select. */
export const CLIENT_STATUS_OPTIONS = Object.entries(CLIENT_STATUS).map(([value, s]) => ({
  value,
  label: s.label,
}))

export function clientStatus(status?: string | null) {
  return (status && CLIENT_STATUS[status]) || CLIENT_STATUS.active
}
