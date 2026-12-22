/**
 * Arabic display helpers for the shell and dashboard — Gregorian calendar,
 * Western digits, and correct number–noun agreement.
 *
 * Deliberately NOT `toLocaleDateString('ar-SA')`: that tag's default calendar
 * and numbering system vary by browser (Arabic-Indic digits in most), so one row
 * could read «١٣ أكتوبر» beside a Western «96,000.01». The month and day names
 * are written out here so every browser renders the same string.
 *
 * Calendar values are `YYYY-MM-DD` strings straight from the server and are
 * parsed as plain numbers — never through `new Date(iso)`, which shifts a day
 * across timezones (see lib/dates.ts).
 */

export const AR_MONTHS = [
  'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
  'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر',
] as const

/** Index 0 = Sunday, matching `Date#getUTCDay()`. */
export const AR_DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'] as const

const YMD = /^(\d{4})-(\d{2})-(\d{2})/

interface YmdParts { y: number; m: number; d: number; weekday: number }

/** Split a `YYYY-MM-DD` value; null when it is not one. */
export function parseYmd(value?: string | null): YmdParts | null {
  const match = value ? YMD.exec(value) : null
  if (!match) return null

  const y = Number(match[1]), m = Number(match[2]), d = Number(match[3])
  // Date.UTC only to learn the weekday — no timezone can move a UTC midnight.
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay()

  return { y, m, d, weekday }
}

/** «الثلاثاء 13 أكتوبر 2026» */
export function formatDayLong(value?: string | null): string {
  const p = parseYmd(value)
  return p ? `${AR_DAYS[p.weekday]} ${p.d} ${AR_MONTHS[p.m - 1]} ${p.y}` : '—'
}

/** «13 أكتوبر 2026» */
export function formatDay(value?: string | null): string {
  const p = parseYmd(value)
  return p ? `${p.d} ${AR_MONTHS[p.m - 1]} ${p.y}` : '—'
}

/** «الثلاثاء 13 أكتوبر» — a date within the year, with its weekday. */
export function formatWeekdayDay(value?: string | null): string {
  const p = parseYmd(value)
  return p ? `${AR_DAYS[p.weekday]} ${p.d} ${AR_MONTHS[p.m - 1]}` : '—'
}

/** «13 أكتوبر» */
export function formatDayShort(value?: string | null): string {
  const p = parseYmd(value)
  return p ? `${p.d} ${AR_MONTHS[p.m - 1]}` : '—'
}

/** Arabic month name for a `YYYY-MM` key. */
export function monthName(key: string): string {
  const m = Number(key.slice(5, 7))
  return AR_MONTHS[m - 1] ?? key
}

/** Friday or Saturday — the courts' weekend. */
export function isWeekend(value: string): boolean {
  const p = parseYmd(value)
  return p ? p.weekday === 5 || p.weekday === 6 : false
}

/** A week's span: «11 – 17 أكتوبر 2026», or across months «27 سبتمبر – 3 أكتوبر 2026». */
export function weekLabel(start: string, end: string): string {
  const a = parseYmd(start), b = parseYmd(end)
  if (!a || !b) return ''
  return a.m === b.m && a.y === b.y
    ? `${a.d} – ${b.d} ${AR_MONTHS[b.m - 1]} ${b.y}`
    : `${a.d} ${AR_MONTHS[a.m - 1]} – ${b.d} ${AR_MONTHS[b.m - 1]} ${b.y}`
}

/** `YYYY-MM-DD` shifted by whole days (calendar arithmetic, timezone-free). */
export function addDaysYmd(value: string, days: number): string {
  const p = parseYmd(value)
  if (!p) return value

  const t = new Date(Date.UTC(p.y, p.m - 1, p.d + days))
  const pad = (n: number) => String(n).padStart(2, '0')

  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`
}

/**
 * An INSTANT (`created_at`, a full ISO timestamp) in the viewer's own timezone:
 * «13 أكتوبر · 10:42». Unlike calendar values, instants should follow the zone.
 */
export function formatInstant(iso?: string | null): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'

  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getDate()} ${AR_MONTHS[d.getMonth()]} · ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** The same instant with its year — «16 مايو 2026 · 11:00» — for an audit trail. */
export function formatInstantLong(iso?: string | null): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'

  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getDate()} ${AR_MONTHS[d.getMonth()]} ${d.getFullYear()} · ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** «صباحاً» / «مساءً» for an `HH:mm` time. */
export function dayPeriod(time: string): string {
  return Number(time.slice(0, 2)) < 12 ? 'صباحاً' : 'مساءً'
}

/* ── Numbers ─────────────────────────────────────────────────────────────── */

/** Whole numbers with Western digits and thousands separators. */
export function formatCount(value: number): string {
  return value.toLocaleString('en-US')
}

/** Money with exactly two decimals — matches lib/contracts' formatMoney. */
export function formatAmount(value: number | string): string {
  const n = typeof value === 'string' ? parseFloat(value) : value
  return Number.isFinite(n) ? n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '0.00'
}

/* ── Number–noun agreement ───────────────────────────────────────────────── */

export interface NounForms {
  /** «جلسة واحدة» */
  one: string
  /** «جلستان» */
  two: string
  /** 3–10, after the number: «جلسات» */
  few: string
  /** 11+, after the number: «جلسة» */
  many: string
}

/**
 * A count with its noun in the right form: 1 → «جلسة واحدة», 2 → «جلستان»,
 * 3–10 → «3 جلسات», 11+ (and 0) → «11 جلسة».
 */
export function countNoun(n: number, forms: NounForms): string {
  if (n === 1) return forms.one
  if (n === 2) return forms.two

  const rem = n % 100
  if (rem >= 3 && rem <= 10) return `${formatCount(n)} ${forms.few}`

  return `${formatCount(n)} ${forms.many}`
}

/**
 * A number of days after «قبل/بعد/منذ» (genitive): 1 → «يوم», 2 → «يومين»,
 * 3–10 → «3 أيام», 11+ → «11 يوماً».
 */
export function daysAfterPreposition(n: number): string {
  const abs = Math.abs(n)
  if (abs === 1) return 'يوم'
  if (abs === 2) return 'يومين'

  const rem = abs % 100
  if (rem >= 3 && rem <= 10) return `${formatCount(abs)} أيام`

  return `${formatCount(abs)} يوماً`
}

/**
 * Days relative to today: 0 → «اليوم», 1 → «غداً», -1 → «أمس»,
 * 4 → «بعد 4 أيام», -2 → «قبل يومين».
 */
export function relativeDays(days: number): string {
  if (days === 0) return 'اليوم'
  if (days === 1) return 'غداً'
  if (days === -1) return 'أمس'

  return days > 0 ? `بعد ${daysAfterPreposition(days)}` : `قبل ${daysAfterPreposition(days)}`
}

/** How long something has been late: «منذ يومين», «منذ 41 يوماً» («منذ اليوم» never). */
export function lateBy(days: number): string {
  if (days >= 0) return 'اليوم'
  return `منذ ${daysAfterPreposition(days)}`
}

/** When something falls due: 0 → «تستحق اليوم», 1 → «تستحق غداً», 2 → «تستحق خلال يومين». */
export function dueIn(days: number): string {
  if (days <= 0) return 'تستحق اليوم'
  if (days === 1) return 'تستحق غداً'
  return `تستحق خلال ${daysAfterPreposition(days)}`
}

/** «صباح الخير» before noon, «مساء الخير» after, by the viewer's clock. */
export function greeting(hour: number = new Date().getHours()): string {
  return hour < 12 ? 'صباح الخير' : 'مساء الخير'
}
