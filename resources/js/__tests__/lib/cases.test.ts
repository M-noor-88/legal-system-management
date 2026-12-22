import { describe, expect, it } from 'vitest'
import { caseStanding, daysBetween, nextTask, reminderText, timelineEvents } from '@/lib/cases'
import type { CaseDocumentRow, CaseHearing, CaseNoteRow, CaseTask } from '@/types/cases'

const sitting = (id: string, date: string, time: string, status: string, result: string | null = null): CaseHearing => ({
  id, date, time, days: 0, type: 'pleading', status, reminder: 1, court: null, division: null, lawyer: null,
  minutes: result ? { result, attendance: null, proceedings: null, decision: null, nextAction: null } : null,
  can: { view: true, addMinutes: false },
})

const NOW = '2026-10-13 11:00'

describe('caseStanding — the file’s three questions', () => {
  const hearings = [
    sitting('future-far', '2026-11-03', '09:00', 'scheduled'),
    sitting('future-near', '2026-10-22', '10:30', 'scheduled'),
    sitting('today-past', '2026-10-13', '09:00', 'scheduled'),
    sitting('older-miss', '2026-10-08', '09:00', 'scheduled'),
    sitting('judged', '2026-08-09', '12:00', 'completed', 'judgment_issued'),
    sitting('held', '2026-09-01', '10:00', 'completed', 'postponed'),
    sitting('off', '2026-10-01', '10:00', 'cancelled'),
  ]

  it('finds the next sitting, the overdue ones oldest first, the last held and the judgment', () => {
    const s = caseStanding(hearings, NOW)
    expect(s.next?.id).toBe('future-near')
    expect(s.missed.map((h) => h.id)).toEqual(['older-miss', 'today-past'])
    expect(s.last?.id).toBe('held')
    expect(s.judgment?.id).toBe('judged')
  })

  it('judges by the minute — a sitting later today is still ahead', () => {
    expect(caseStanding([sitting('later', '2026-10-13', '13:00', 'scheduled')], NOW).next?.id).toBe('later')
  })

  it('has nothing to say about an empty calendar', () => {
    expect(caseStanding([], NOW)).toEqual({ next: null, missed: [], last: null, judgment: null })
  })
})

describe('nextTask', () => {
  it('is the earliest-due open task', () => {
    const t = (id: string, due: string, status: string) => ({ id, title: id, status, priority: 'high', due, days: 0, reminder: 0, assignee: null, can: { view: true, complete: false } }) as CaseTask
    expect(nextTask([t('done', '2026-01-01', 'completed'), t('late', '2026-10-30', 'new'), t('soon', '2026-10-20', 'in_progress')])?.id).toBe('soon')
    expect(nextTask([t('done', '2026-01-01', 'completed')])).toBeNull()
  })
})

describe('timelineEvents — «مسار القضية»', () => {
  const doc = (id: string, date: string): CaseDocumentRow => ({ id, name: id, type: 'pdf', size: 1, shared: false, clientUpload: false, uploader: null, date, can: { delete: false } })
  const note: CaseNoteRow = { id: 'n1', content: 'ملاحظة', author: null, at: null, date: '2026-06-25', can: { delete: false } }
  const task = { id: 't1', title: 'مهمة', status: 'new', priority: 'high', due: '2026-10-20', days: 7, reminder: 0, assignee: null, can: { view: true, complete: false } } as CaseTask
  const src = {
    hearings: [sitting('h1', '2026-06-15', '09:30', 'completed', 'heard'), sitting('h2', '2026-10-22', '10:30', 'scheduled')],
    tasks: [task], notes: [note],
    documents: [doc('a', '2026-05-15'), doc('b', '2026-05-16'), doc('c', '2026-07-01')],
    filed: '2026-05-16',
  }

  it('shows the sittings newest first, the filing always last', () => {
    expect(timelineEvents(src, false).map((e) => e.key)).toEqual(['h-h2', 'h-h1', 'filed'])
  })

  it('folds in every event, with documents on consecutive days as one', () => {
    const events = timelineEvents(src, true)
    expect(events.map((e) => e.key)).toEqual(['h-h2', 't-t1', 'd-c', 'n-n1', 'h-h1', 'd-a', 'filed'])
    const run = events.find((e) => e.key === 'd-a')
    expect(run && run.kind === 'docs' && [run.from, run.to, run.documents.length]).toEqual(['2026-05-15', '2026-05-16', 2])
  })

  it('has no filing line for a case without a filing date', () => {
    expect(timelineEvents({ ...src, filed: null }, false).map((e) => e.key)).toEqual(['h-h2', 'h-h1'])
  })
})

describe('small vocabulary', () => {
  it('reminderText agrees the number and says when there is none', () => {
    expect(reminderText(0)).toBe('التذكير يوم الجلسة')
    expect(reminderText(1)).toBe('التذكير قبل يوم')
    expect(reminderText(2)).toBe('التذكير قبل يومين')
    expect(reminderText(7)).toBe('التذكير قبل 7 أيام')
  })

  it('daysBetween counts calendar days across a month', () => {
    expect(daysBetween('2026-05-30', '2026-06-02')).toBe(3)
    expect(daysBetween('2026-06-02', '2026-05-30')).toBe(-3)
  })
})
