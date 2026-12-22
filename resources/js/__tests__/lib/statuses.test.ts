import { describe, expect, it } from 'vitest'
import {
  caseOutcome, caseStatus, clientStatus, contractStatus, hearingResultTone, hearingState,
  invoiceStatus, isCaseOpen, portalOpen, taskStatus,
} from '@/lib/statuses'
import { dueIn, formatWeekdayDay } from '@/lib/format'

describe('lib/statuses — the one registry', () => {
  it('maps every client status to a label and a TONE key', () => {
    expect(clientStatus('active')).toEqual({ label: 'نشط', tone: 'success' })
    expect(clientStatus('inactive')).toEqual({ label: 'غير نشط', tone: 'neutral' })
    expect(clientStatus('suspended')).toEqual({ label: 'موقوف', tone: 'warning' })
    expect(clientStatus('bogus').label).toBe('—')
  })

  it('reads the portal as open only when both gates agree', () => {
    expect(portalOpen(true, 'active')).toBe(true)
    // Dormant is not halted — an inactive client may still read their file.
    expect(portalOpen(true, 'inactive')).toBe(true)
    expect(portalOpen(true, 'suspended')).toBe(false)
    expect(portalOpen(false, 'active')).toBe(false)
  })

  it('knows open from closed cases and names outcomes', () => {
    expect(caseStatus('active')).toEqual({ label: 'نشطة', tone: 'info' })
    expect(caseStatus('closed').tone).toBe('neutral')
    expect(isCaseOpen('suspended')).toBe(true)
    expect(isCaseOpen('closed')).toBe(false)
    expect(caseOutcome('won')).toEqual({ label: 'فوز', tone: 'success' })
    expect(caseOutcome('lost')?.tone).toBe('danger')
    expect(caseOutcome(null)).toBeNull()
  })

  describe('hearingState(h, now)', () => {
    const now = '2026-10-13 11:00'

    it('calls a scheduled hearing that has passed «بانتظار المحضر», not «قادمة»', () => {
      expect(hearingState({ status: 'scheduled', date: '2026-10-08', time: '09:00' }, now))
        .toEqual({ label: 'بانتظار المحضر', tone: 'danger' })
      // Earlier the same day still counts as passed.
      expect(hearingState({ status: 'scheduled', date: '2026-10-13', time: '09:30' }, now).label).toBe('بانتظار المحضر')
    })

    it('marks later today gold and the future as «قادمة»', () => {
      expect(hearingState({ status: 'scheduled', date: '2026-10-13', time: '13:00' }, now)).toEqual({ label: 'اليوم', tone: 'gold' })
      expect(hearingState({ status: 'scheduled', date: '2026-10-22', time: '10:30' }, now)).toEqual({ label: 'قادمة', tone: 'info' })
    })

    it('reads held and cancelled hearings from the status alone', () => {
      expect(hearingState({ status: 'completed', date: '2026-08-13' }, now)).toEqual({ label: 'منعقدة', tone: 'success' })
      expect(hearingState({ status: 'cancelled', date: '2026-11-01' }, now).label).toBe('ملغاة')
    })
  })

  it('colours a hearing result', () => {
    expect(hearingResultTone('postponed')).toBe('warning')
    expect(hearingResultTone('judgment_issued')).toBe('success')
    expect(hearingResultTone(undefined)).toBe('neutral')
  })

  it('covers tasks, invoices and fee contracts', () => {
    expect(taskStatus('in_progress')).toEqual({ label: 'قيد التنفيذ', tone: 'info' })
    expect(invoiceStatus('overdue')).toEqual({ label: 'متأخرة', tone: 'danger' })
    expect(contractStatus('active').tone).toBe('success')
  })
})

describe('lib/format additions', () => {
  it('writes a weekday date in Gregorian with Western digits', () => {
    expect(formatWeekdayDay('2026-10-14')).toBe('الأربعاء 14 أكتوبر')
    expect(formatWeekdayDay('2026-10-14')).not.toMatch(/[٠-٩]/)
  })

  it('says when something falls due', () => {
    expect(dueIn(0)).toBe('تستحق اليوم')
    expect(dueIn(1)).toBe('تستحق غداً')
    expect(dueIn(2)).toBe('تستحق خلال يومين')
    expect(dueIn(5)).toBe('تستحق خلال 5 أيام')
    expect(dueIn(12)).toBe('تستحق خلال 12 يوماً')
  })
})
