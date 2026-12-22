import { addDaysYmd, AR_MONTHS, daysAfterPreposition, formatCount, parseYmd, type NounForms } from '@/lib/format'
import type { HearingRow } from '@/types/hearings'

/**
 * The hearing screens' shared vocabulary and calendar arithmetic. Everything is
 * plain `YYYY-MM-DD` / `HH:mm` string work — no `Date` in a local timezone, and
 * never `toISOString()`, which shifts a day across the date line (DATA-01).
 */

export { HEARINGS } from '@/lib/cases'

/** «جلسة واحدة قادمة» … after a verb that agrees: «7 جلسات قادمة». */
export const UPCOMING: NounForms = { one: 'جلسة واحدة قادمة', two: 'جلستان قادمتان', few: 'جلسات قادمة', many: 'جلسة قادمة' }

/** The Sunday that opens `date`'s week. */
export function weekStartOf(date: string): string {
  const p = parseYmd(date)
  return p ? addDaysYmd(date, -p.weekday) : date
}

/** «أكتوبر 2026» */
export function monthTitle(month: number, year: number): string {
  return `${AR_MONTHS[month - 1] ?? ''} ${year}`
}

/** The month before or after, as `{month, year}`. */
export function shiftMonth(month: number, year: number, by: number): { month: number; year: number } {
  const index = year * 12 + (month - 1) + by
  return { month: (index % 12) + 1, year: Math.floor(index / 12) }
}

/** Every day from `start` to `end`, inclusive. */
export function daysBetweenInclusive(start: string, end: string): string[] {
  const out: string[] = []
  for (let d = start; d <= end && out.length < 62; d = addDaysYmd(d, 1)) out.push(d)
  return out
}

/** Rows by calendar day, each day's rows in time order. */
export function groupByDay(rows: HearingRow[]): Map<string, HearingRow[]> {
  const groups = new Map<string, HearingRow[]>()
  for (const r of rows) groups.set(r.date, [...(groups.get(r.date) ?? []), r])
  return groups
}

/** «جلسة واحدة» · «جلستان» · «3 جلسات» — the count in a day header. */
export function dayCount(n: number): string {
  if (n === 0) return ''
  if (n === 1) return 'جلسة واحدة'
  if (n === 2) return 'جلستان'
  const rem = n % 100
  return rem >= 3 && rem <= 10 ? `${formatCount(n)} جلسات` : `${formatCount(n)} جلسة`
}

/** The relative chip on a day header, with its class. */
export function dayChip(days: number): { label: string; className: string } {
  if (days === 0) return { label: 'اليوم', className: 'bg-navy-800 text-white' }
  if (days === 1) return { label: 'غداً', className: 'bg-gold-500 text-navy-900' }
  if (days === -1) return { label: 'أمس', className: 'bg-line-2 text-ink-2' }
  if (days > 1) {
    return { label: `بعد ${daysAfterPreposition(days)}`, className: days <= 7 ? 'bg-gold-50 text-gold-700' : 'bg-line-2 text-ink-2' }
  }
  return { label: `قبل ${daysAfterPreposition(days)}`, className: 'bg-line-2 text-ink-2' }
}

/** Minutes since midnight of an `HH:mm` time. */
export function minutesOf(time: string): number {
  return Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5))
}

/** «30 دقيقة» · «ساعة» · «ساعتان» · «1.5 ساعة» · «3 ساعات» — the gap between two sittings. */
export function gapText(minutes: number): string {
  const m = Math.abs(minutes)
  if (m < 60) return m === 1 ? 'دقيقة' : m === 2 ? 'دقيقتان' : m <= 10 ? `${m} دقائق` : `${m} دقيقة`
  if (m === 60) return 'ساعة'
  if (m === 120) return 'ساعتان'
  if (m % 60 !== 0) return `${(m / 60).toFixed(1).replace(/\.0$/, '')} ساعة`
  const h = m / 60
  return h <= 10 ? `${h} ساعات` : `${h} ساعة`
}

/** A date and a time as one value the server parses in office time — `YYYY-MM-DD HH:mm`. */
export function joinDateTime(date: string, time: string): string {
  return date && time ? `${date} ${time}` : ''
}

/** The one-line summary «نسخ بيانات الجلسة» puts on the clipboard. */
export function hearingLine(parts: (string | null | undefined)[]): string {
  return parts.filter(Boolean).join(' · ')
}
