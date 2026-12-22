/**
 * Calendar-date helpers.
 *
 * A due date is a day-precision fact — "the 1st of July", not an instant — and
 * must never be shifted by a timezone. `new Date(iso)` shifts it; everything
 * here does not.
 *
 * ── The server-side contract these helpers depend on ───────────────────────
 * The column must be cast `date:Y-m-d`, so the payload is `"2026-07-01"`.
 *
 * A plain `date` cast is NOT safe: it serialises through `toJSON()`, which
 * converts the Carbon (built at the app timezone, Asia/Riyadh) to UTC — so
 * 2026-07-01 leaves the server as `"2026-06-30T21:00:00.000000Z"` and reading
 * the leading day gives the 30th. See `Task::casts()`. If you point these
 * helpers at a new column, fix its cast first.
 *
 * Use `fmtDate`/`fmtDateTime` from DetailKit for genuine instants
 * (`created_at`, `reminder_sent_at`) — those *should* render in the viewer's
 * zone.
 */

const CALENDAR_RE = /^(\d{4})-(\d{2})-(\d{2})/

/** The `YYYY-MM-DD` head of an ISO string, or null when unparseable. */
export function calendarKey(iso?: string | null): string | null {
  if (!iso) return null
  const m = CALENDAR_RE.exec(iso)
  return m ? `${m[1]}-${m[2]}-${m[3]}` : null
}

/** A local-midnight Date for a calendar value — safe to format, never shifted. */
export function toCalendarDate(iso?: string | null): Date | null {
  const m = iso ? CALENDAR_RE.exec(iso) : null
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null
}

/** Value for an `<input type="date">`. */
export function calendarInput(iso?: string | null): string {
  return calendarKey(iso) ?? ''
}

/** Today as `YYYY-MM-DD` in the viewer's own timezone. */
export function todayKey(): string {
  const now = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`
}

/**
 * A `Date` rendered for `<input type="datetime-local">`, in the viewer's own
 * timezone.
 *
 * 🔴 NOT `toISOString().slice(0, 16)`, however tempting the one-liner is.
 * `toISOString()` converts to UTC, and the server stores instants at the app
 * timezone (Asia/Riyadh) and serialises them as UTC — so a hearing at 10:00
 * arrives as `…T07:00:00Z` and that shortcut puts **07:00** in the control. The
 * operator then saves a form they never touched and the hearing silently moves
 * three hours earlier, every single time.
 *
 * Unlike the calendar helpers above, this one is MEANT to be timezone-aware: a
 * hearing is a genuine instant, not a day-precision fact.
 */
export function dateTimeLocalValue(date?: Date | string | null): string {
  if (!date) return ''

  const d = date instanceof Date ? date : new Date(date)
  if (Number.isNaN(d.getTime())) return ''

  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
    + `T${p(d.getHours())}:${p(d.getMinutes())}`
}

/**
 * The earliest moment a hearing may be scheduled for — the `min` of its date
 * control, mirroring `HearingController::scheduledAtRule()`.
 *
 * Two floors, the later one wins: today, and the day the case was filed. The
 * server demands STRICTLY after the filing date, so the first admissible minute
 * of that day is 00:01 rather than midnight — otherwise the picker would offer
 * one value the server then refuses.
 */
export function minHearingDateTime(filedAt?: string | null): string {
  const now = new Date()
  const floors = [new Date(now.getFullYear(), now.getMonth(), now.getDate())]

  const filed = toCalendarDate(filedAt)
  if (filed) {
    filed.setMinutes(1)
    floors.push(filed)
  }

  return dateTimeLocalValue(new Date(Math.max(...floors.map((d) => d.getTime()))))
}

/** Localised calendar date. Returns `—` for null so callers can render directly. */
export function fmtCalendar(iso?: string | null, options?: Intl.DateTimeFormatOptions): string {
  const d = toCalendarDate(iso)
  if (!d) return '—'
  return d.toLocaleDateString('ar-SA', options ?? { year: 'numeric', month: 'long', day: 'numeric' })
}

/**
 * Whole days from today to `iso`, in calendar terms.
 * Negative = in the past. Null when the value is missing.
 */
export function daysUntil(iso?: string | null): number | null {
  const target = toCalendarDate(iso)
  if (!target) return null
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  return Math.round((target.getTime() - today.getTime()) / 86_400_000)
}

/** Shift a calendar value by `days`, staying in calendar space. */
export function addCalendarDays(iso: string | null | undefined, days: number): string | null {
  const d = toCalendarDate(iso)
  if (!d) return null
  d.setDate(d.getDate() + days)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

/* ── Due-date risk ─────────────────────────────────────────────────────────── */

export type DueRisk = 'overdue' | 'today' | 'soon' | 'later' | 'done' | 'none'

/**
 * How urgent a due date is, in calendar terms. Domain-neutral on purpose: the
 * *level* is the same arithmetic for a task, a request or an obligation, but the
 * Arabic phrasing is not — «متأخرة» (مهمة) vs «متأخر» (طلب) — so each domain lib
 * (`lib/tasks.ts`, `lib/advisory.ts`) writes its own sentence over this level.
 *
 * `closed` is respected: a finished record is never "late", whatever the date.
 */
export function dueRiskLevel(iso?: string | null, closed = false): { risk: DueRisk; days: number | null } {
  const days = daysUntil(iso)

  if (closed) return { risk: 'done', days }
  if (days === null) return { risk: 'none', days: null }
  if (days < 0) return { risk: 'overdue', days }
  if (days === 0) return { risk: 'today', days }
  if (days <= 2) return { risk: 'soon', days }

  return { risk: 'later', days }
}

/** Text colour for a due-date cell, matched to `dueRiskLevel`. Language-free. */
export const DUE_TEXT_TONE: Record<DueRisk, string> = {
  overdue: 'font-bold text-[#d24a4a]',
  today:   'font-bold text-[#b8902a]',
  soon:    'font-semibold text-[#d39400]',
  later:   'text-[#1c2434]',
  done:    'text-[#5b6677]',
  none:    'text-[#a8b0be]',
}
