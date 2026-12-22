import { describe, expect, it } from 'vitest'
import { HEARING_PHASE, hearingPhase, hearingResultTone, hearingState } from '@/lib/statuses'
import { REMINDER_OPTIONS, reminderDay, reminderLabel, reminderShort } from '@/lib/reminders'
import { dayChip, dayCount, gapText, joinDateTime, monthTitle, shiftMonth, weekStartOf } from '@/lib/hearings'
import { isWeekend, weekLabel } from '@/lib/format'

const NOW = '2026-10-13 11:00'

describe('hearingPhase — the twin of Hearing::phaseAt()', () => {
  it('reads «بانتظار المحضر» off a scheduled sitting whose time has passed — computed, never stored', () => {
    expect(hearingPhase({ status: 'scheduled', date: '2026-10-08', time: '09:00' }, NOW)).toBe('missing')
    expect(hearingPhase({ status: 'scheduled', date: '2026-10-13', time: '10:59' }, NOW)).toBe('missing')
    expect(hearingPhase({ status: 'scheduled', date: '2026-10-13', time: '11:00' }, NOW)).toBe('upcoming')
    expect(hearingPhase({ status: 'completed', date: '2026-10-20' }, NOW)).toBe('held')
    expect(hearingPhase({ status: 'cancelled', date: '2026-10-01' }, NOW)).toBe('cancelled')
    expect(hearingPhase({ status: 'bogus', date: '2026-10-01' }, NOW)).toBeNull()
  })

  it('labels the four phases once, «منعقدة» for a held sitting', () => {
    expect(HEARING_PHASE).toEqual({
      upcoming: { label: 'قادمة', tone: 'info' },
      missing: { label: 'بانتظار المحضر', tone: 'danger' },
      held: { label: 'منعقدة', tone: 'success' },
      cancelled: { label: 'ملغاة', tone: 'neutral' },
    })
    expect(hearingState({ status: 'scheduled', date: '2026-10-14', time: '09:30' }, NOW)).toEqual(HEARING_PHASE.upcoming)
  })

  it('takes a result’s colour from its lookup, falling back by key', () => {
    expect(hearingResultTone('postponed')).toBe('warning')
    expect(hearingResultTone('postponed', 'rose')).toBe('danger')
    // An administrator's own result, coloured in master data.
    expect(hearingResultTone('dismissed', 'rose')).toBe('danger')
    expect(hearingResultTone('dismissed')).toBe('neutral')
  })
})

describe('lib/reminders — one set of lead times for hearings and tasks (LIT-17)', () => {
  it('offers 0/1/2/3/7/14, phrased for a sentence and for a segmented control', () => {
    expect(REMINDER_OPTIONS.map((o) => [o.value, o.label, o.short])).toEqual([
      [0, 'في نفس اليوم', 'في يومها'],
      [1, 'قبل يوم واحد', 'قبل يوم'],
      [2, 'قبل يومين', 'قبل يومين'],
      [3, 'قبل 3 أيام', 'قبل 3 أيام'],
      [7, 'قبل أسبوع', 'قبل أسبوع'],
      [14, 'قبل أسبوعين', 'قبل أسبوعين'],
    ])
  })

  it('agrees the noun with any other number the server allows', () => {
    expect(reminderLabel(21)).toBe('قبل 3 أسابيع')
    expect(reminderLabel(11)).toBe('قبل 11 يوماً')
    expect(reminderShort(5)).toBe('قبل 5 أيام')
  })

  it('counts the reminder day back from the sitting in calendar terms', () => {
    expect(reminderDay('2026-11-01', 1)).toBe('2026-10-31')
    expect(reminderDay('2026-03-01', 7)).toBe('2026-02-22')
    expect(reminderDay('2026-10-29', 0)).toBe('2026-10-29')
  })
})

describe('lib/hearings — calendar arithmetic and wording', () => {
  it('finds a week’s Sunday and labels the span', () => {
    expect(weekStartOf('2026-10-13')).toBe('2026-10-11')
    expect(weekStartOf('2026-10-11')).toBe('2026-10-11')
    expect(weekLabel('2026-10-11', '2026-10-17')).toBe('11 – 17 أكتوبر 2026')
    expect(weekLabel('2026-09-27', '2026-10-03')).toBe('27 سبتمبر – 3 أكتوبر 2026')
  })

  it('knows the courts’ weekend', () => {
    expect(isWeekend('2026-10-16')).toBe(true)
    expect(isWeekend('2026-10-17')).toBe(true)
    expect(isWeekend('2026-10-18')).toBe(false)
  })

  it('pages months across the year boundary', () => {
    expect(shiftMonth(12, 2026, 1)).toEqual({ month: 1, year: 2027 })
    expect(shiftMonth(1, 2026, -1)).toEqual({ month: 12, year: 2025 })
    expect(monthTitle(10, 2026)).toBe('أكتوبر 2026')
  })

  it('words a day header’s chip and count', () => {
    expect(dayChip(0).label).toBe('اليوم')
    expect(dayChip(1).label).toBe('غداً')
    expect(dayChip(2).label).toBe('بعد يومين')
    expect(dayChip(16).label).toBe('بعد 16 يوماً')
    expect(dayChip(-5).label).toBe('قبل 5 أيام')
    expect([dayCount(0), dayCount(1), dayCount(2), dayCount(3), dayCount(11)]).toEqual(['', 'جلسة واحدة', 'جلستان', '3 جلسات', '11 جلسة'])
  })

  it('measures the gap between two sittings in words', () => {
    expect(gapText(30)).toBe('30 دقيقة')
    expect(gapText(60)).toBe('ساعة')
    expect(gapText(90)).toBe('1.5 ساعة')
    expect(gapText(120)).toBe('ساعتان')
    expect(gapText(180)).toBe('3 ساعات')
  })

  it('joins a day and a time into one office-time value, never an ISO instant', () => {
    expect(joinDateTime('2026-10-29', '10:00')).toBe('2026-10-29 10:00')
    expect(joinDateTime('', '10:00')).toBe('')
  })
})
