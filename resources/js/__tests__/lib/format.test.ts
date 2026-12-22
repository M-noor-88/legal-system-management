import { describe, it, expect } from 'vitest'
import {
  addDaysYmd, countNoun, daysAfterPreposition, formatDay, formatDayLong, formatDayShort,
  formatAmount, greeting, lateBy, monthName, parseYmd, relativeDays,
} from '@/lib/format'

const HEARINGS = { one: 'جلسة واحدة', two: 'جلستان', few: 'جلسات', many: 'جلسة' }

describe('lib/format', () => {
  it('formats calendar days in Gregorian Arabic with Western digits, never shifting a day', () => {
    expect(formatDayLong('2026-10-13')).toBe('الثلاثاء 13 أكتوبر 2026')
    expect(formatDayLong('2026-10-11')).toBe('الأحد 11 أكتوبر 2026')
    expect(formatDay('2026-01-01')).toBe('1 يناير 2026')
    expect(formatDayShort('2026-12-31T00:00:00Z')).toBe('31 ديسمبر')
    expect(formatDayLong(null)).toBe('—')
    expect(formatDayLong('not a date')).toBe('—')
    expect(parseYmd('2026-10-17')?.weekday).toBe(6) // Saturday
  })

  it('moves calendar dates across months and years', () => {
    expect(addDaysYmd('2026-10-11', 7)).toBe('2026-10-18')
    expect(addDaysYmd('2026-10-04', -7)).toBe('2026-09-27')
    expect(addDaysYmd('2026-12-27', 7)).toBe('2027-01-03')
    expect(addDaysYmd('2028-02-27', 2)).toBe('2028-02-29')
  })

  it('names months from a YYYY-MM key', () => {
    expect(monthName('2026-10')).toBe('أكتوبر')
    expect(monthName('2026-05')).toBe('مايو')
  })

  it('agrees a count with its noun', () => {
    expect(countNoun(1, HEARINGS)).toBe('جلسة واحدة')
    expect(countNoun(2, HEARINGS)).toBe('جلستان')
    expect(countNoun(3, HEARINGS)).toBe('3 جلسات')
    expect(countNoun(10, HEARINGS)).toBe('10 جلسات')
    expect(countNoun(11, HEARINGS)).toBe('11 جلسة')
    expect(countNoun(100, HEARINGS)).toBe('100 جلسة')
    expect(countNoun(103, HEARINGS)).toBe('103 جلسات')
    expect(countNoun(1500, HEARINGS)).toBe('1,500 جلسة')
  })

  it('counts days after a preposition', () => {
    expect(daysAfterPreposition(1)).toBe('يوم')
    expect(daysAfterPreposition(2)).toBe('يومين')
    expect(daysAfterPreposition(-5)).toBe('5 أيام')
    expect(daysAfterPreposition(41)).toBe('41 يوماً')
  })

  it('speaks of days relative to today', () => {
    expect(relativeDays(0)).toBe('اليوم')
    expect(relativeDays(1)).toBe('غداً')
    expect(relativeDays(-1)).toBe('أمس')
    expect(relativeDays(4)).toBe('بعد 4 أيام')
    expect(relativeDays(-2)).toBe('قبل يومين')
    expect(lateBy(-41)).toBe('منذ 41 يوماً')
    expect(lateBy(-1)).toBe('منذ يوم')
  })

  it('formats money with two decimals and greets by the hour', () => {
    expect(formatAmount(96000.01)).toBe('96,000.01')
    expect(formatAmount('21150')).toBe('21,150.00')
    expect(formatAmount('x')).toBe('0.00')
    expect(greeting(9)).toBe('صباح الخير')
    expect(greeting(15)).toBe('مساء الخير')
  })
})
