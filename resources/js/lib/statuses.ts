import type { Tone } from '@/Components/dashboard/types'

/**
 * The ONE place a status becomes words and a colour.
 *
 * Every function returns `{label, tone}`, where `tone` is a key of `TONE` in
 * Components/dashboard/kit.tsx — so the clients, cases and hearings screens
 * cannot drift from the dashboard, or from each other, on what «بانتظار المحضر»
 * looks like. Labels mirror the PHP enums' `label()`; the single deliberate
 * difference is a held hearing, «منعقدة», which is what the screens call it.
 */

export type ToneKey = Tone | 'gold' | 'navy'

export interface StatusView {
  label: string
  tone: ToneKey
}

const FALLBACK: StatusView = { label: '—', tone: 'neutral' }

/* ── Clients ──────────────────────────────────────────────────────────── */

const CLIENT: Record<string, StatusView> = {
  active:    { label: 'نشط',     tone: 'success' },
  inactive:  { label: 'غير نشط', tone: 'neutral' },
  suspended: { label: 'موقوف',   tone: 'warning' },
}

export const CLIENT_STATUS_VALUES = ['active', 'inactive', 'suspended'] as const

export function clientStatus(status?: string | null): StatusView {
  return (status && CLIENT[status]) || FALLBACK
}

/**
 * Is the portal really open? Two gates, as on the server: an account
 * (`portal_active`) AND a relationship that admits it — a suspended client is
 * refused at the door (ClientStatus::allowsPortalLogin).
 */
export function portalOpen(portalActive: boolean, status?: string | null): boolean {
  return portalActive && status !== 'suspended'
}

/* ── Cases ────────────────────────────────────────────────────────────── */

const CASE: Record<string, StatusView> = {
  new:       { label: 'جديدة',  tone: 'info' },
  active:    { label: 'نشطة',   tone: 'info' },
  suspended: { label: 'معلّقة', tone: 'warning' },
  completed: { label: 'مكتملة', tone: 'neutral' },
  closed:    { label: 'مغلقة',  tone: 'neutral' },
}

export const OPEN_CASE_STATUSES = ['new', 'active', 'suspended'] as const

export function caseStatus(status?: string | null): StatusView {
  return (status && CASE[status]) || FALLBACK
}

export function isCaseOpen(status?: string | null): boolean {
  return (OPEN_CASE_STATUSES as readonly string[]).includes(status ?? '')
}

const OUTCOME: Record<string, StatusView> = {
  won:     { label: 'فوز',    tone: 'success' },
  lost:    { label: 'خسارة',  tone: 'danger' },
  settled: { label: 'تسوية',  tone: 'info' },
}

export function caseOutcome(outcome?: string | null): StatusView | null {
  return (outcome && OUTCOME[outcome]) || null
}

/* ── Hearings ─────────────────────────────────────────────────────────── */

export interface HearingLike {
  status: string
  /** `YYYY-MM-DD` */
  date: string
  /** `HH:mm`, office time */
  time?: string | null
}

/** The four phases of a sitting — the twin of `Hearing::phaseAt()` on the server. */
export type HearingPhase = 'upcoming' | 'missing' | 'held' | 'cancelled'

export const HEARING_PHASE: Record<HearingPhase, StatusView> = {
  upcoming:  { label: 'قادمة',          tone: 'info' },
  missing:   { label: 'بانتظار المحضر', tone: 'danger' },
  held:      { label: 'منعقدة',         tone: 'success' },
  cancelled: { label: 'ملغاة',          tone: 'neutral' },
}

/**
 * Which phase a hearing is in NOW — the status column alone cannot say it: a
 * `scheduled` hearing whose time has passed is not upcoming, it is waiting for
 * its minutes. `now` is passed in (`YYYY-MM-DD HH:mm`, office time) so every row
 * on a page is judged against the same instant, and tests are deterministic.
 */
export function hearingPhase(h: HearingLike, now: string): HearingPhase | null {
  if (h.status === 'completed') return 'held'
  if (h.status === 'cancelled') return 'cancelled'
  if (h.status !== 'scheduled') return null

  return `${h.date} ${h.time ?? '00:00'}` < now ? 'missing' : 'upcoming'
}

/**
 * Where a hearing stands, as a label and a tone. One refinement over the phase:
 * a sitting later TODAY reads «اليوم» in gold — in a list, that outranks «قادمة».
 */
export function hearingState(h: HearingLike, now: string): StatusView {
  const phase = hearingPhase(h, now)
  if (!phase) return FALLBACK
  if (phase === 'upcoming' && h.date === now.slice(0, 10)) return { label: 'اليوم', tone: 'gold' }

  return HEARING_PHASE[phase]
}

const RESULT_TONE: Record<string, ToneKey> = {
  heard:           'info',
  postponed:       'warning',
  reserved:        'gold',
  judgment_issued: 'success',
}

/** The master-data colour tokens (lib/lookups) as TONE keys. */
const LOOKUP_COLOR_TONE: Record<string, ToneKey> = {
  blue: 'info', sky: 'info', emerald: 'success', amber: 'warning', rose: 'danger',
  gold: 'gold', violet: 'navy', indigo: 'navy', slate: 'neutral',
}

/**
 * The colour of a hearing's recorded result. The label AND the colour are the
 * `hearing_result` lookup's own — an administrator may add a result — with a
 * fixed tone per known key as the fallback when the lookup carries none.
 */
export function hearingResultTone(result?: string | null, color?: string | null): ToneKey {
  return (color && LOOKUP_COLOR_TONE[color]) || (result && RESULT_TONE[result]) || 'neutral'
}

/* ── Tasks ────────────────────────────────────────────────────────────── */

const TASK: Record<string, StatusView> = {
  new:         { label: 'جديدة',       tone: 'neutral' },
  in_progress: { label: 'قيد التنفيذ', tone: 'info' },
  completed:   { label: 'مكتملة',      tone: 'success' },
  overdue:     { label: 'متأخرة',      tone: 'danger' },
}

export function taskStatus(status?: string | null): StatusView {
  return (status && TASK[status]) || FALLBACK
}

/* ── Finance ──────────────────────────────────────────────────────────── */

const INVOICE: Record<string, StatusView> = {
  draft:          { label: 'مسودة',          tone: 'neutral' },
  sent:           { label: 'مرسلة',          tone: 'info' },
  partially_paid: { label: 'مدفوعة جزئياً',  tone: 'warning' },
  paid:           { label: 'مدفوعة',         tone: 'success' },
  overdue:        { label: 'متأخرة',         tone: 'danger' },
}

export function invoiceStatus(status?: string | null): StatusView {
  return (status && INVOICE[status]) || FALLBACK
}

const CONTRACT: Record<string, StatusView> = {
  pending_approval: { label: 'بانتظار موافقة العميل', tone: 'warning' },
  active:           { label: 'ساري',                  tone: 'success' },
  rejected:         { label: 'مرفوض',                 tone: 'danger' },
  completed:        { label: 'مكتمل',                 tone: 'neutral' },
  cancelled:        { label: 'ملغى',                  tone: 'neutral' },
}

export function contractStatus(status?: string | null): StatusView {
  return (status && CONTRACT[status]) || FALLBACK
}
