import { addDaysYmd, daysAfterPreposition } from '@/lib/format'

/**
 * ONE set of reminder lead times for every record that reminds — hearings and
 * tasks alike (LIT-17). The server accepts 0–30; the forms offer these.
 */
export const REMINDER_DAYS = [0, 1, 2, 3, 7, 14] as const

/** The lead time in a sentence: «قبل يوم واحد», «قبل أسبوعين». */
export function reminderLabel(days: number): string {
  if (days === 0) return 'في نفس اليوم'
  if (days === 1) return 'قبل يوم واحد'
  if (days === 2) return 'قبل يومين'
  if (days % 7 === 0) {
    const weeks = days / 7
    return weeks === 1 ? 'قبل أسبوع' : weeks === 2 ? 'قبل أسبوعين' : `قبل ${weeks} أسابيع`
  }
  return `قبل ${daysAfterPreposition(days)}`
}

/** The lead time on a segmented control: «في يومها», «قبل يوم», «قبل أسبوعين». */
export function reminderShort(days: number): string {
  if (days === 0) return 'في يومها'
  if (days === 1) return 'قبل يوم'
  return reminderLabel(days)
}

export const REMINDER_OPTIONS = REMINDER_DAYS.map((days) => ({
  value: days,
  label: reminderLabel(days),
  short: reminderShort(days),
}))

/** The calendar day a reminder goes out: `days` before `date` (it is sent at 08:00). */
export function reminderDay(date: string, days: number): string {
  return addDaysYmd(date, -Math.max(0, days))
}

/** The hour every reminder is sent — the reminder jobs are delayed to it. */
export const REMINDER_HOUR = '08:00'
