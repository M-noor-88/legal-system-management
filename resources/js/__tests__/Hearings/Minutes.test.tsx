import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import HearingMinutes from '@/Pages/Hearings/Minutes'
import type { HearingIdentity } from '@/types/hearings'
import type { SentForm } from '../support/statefulForm'

/* A useForm that really holds state, and records what `transform()` would send. */
const sent = vi.hoisted(() => ({ calls: [] as SentForm['calls'] }))

vi.mock('@inertiajs/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@inertiajs/react')>()
  const React = await import('react')
  const { statefulUseForm } = await import('../support/statefulForm')
  return {
    ...actual,
    Head: () => null,
    router: { visit: vi.fn(), get: vi.fn(), post: vi.fn(), reload: vi.fn(), on: vi.fn(() => vi.fn()) },
    usePage: vi.fn(() => ({
      props: {
        auth: { user: { id: '1', name: 'مدير', role: 'x', is_active: true, permissions: {} } }, flash: {},
        lookups: {
          hearing_type: [{ value: 'pleading', label: 'مرافعة' }, { value: 'judgment', label: 'نطق بالحكم' }],
          hearing_result: [
            { value: 'heard', label: 'تم سماع المرافعة', color: 'blue' },
            { value: 'postponed', label: 'تأجيل', color: 'amber' },
            { value: 'reserved', label: 'حجز للحكم', color: 'gold' },
            { value: 'judgment_issued', label: 'النطق بالحكم', color: 'emerald' },
          ],
          client_attendance: [{ value: 'present', label: 'حاضر' }, { value: 'absent', label: 'غائب' }, { value: 'represented', label: 'ممثَّل بوكيل' }],
          task_priority: [], party_role: [], client_role: [], case_type: [],
        },
      },
      url: '/hearings/h8/minutes', component: 'Hearings/Minutes',
    })),
    useForm: statefulUseForm(React, sent),
  }
})

beforeEach(() => { sent.calls.length = 0 })

const hearing: HearingIdentity = {
  id: 'h8', date: '2026-10-08', time: '09:00', days: -5, type: 'pleading', status: 'scheduled', phase: 'missing', notes: null,
  court: { name: 'المحكمة الإدارية', city: 'الرياض', label: 'المحكمة الإدارية · الرياض' }, division: 'الدائرة الإدارية الرابعة',
  lawyer: { id: 'u2', name: 'ماجد بن سليمان الحمدان' },
  reminder: { days: 1, at: '2026-10-07 08:00', sent: '2026-10-07 08:00' },
  minutes: null,
  case: {
    id: 'k8', number: 'C-0008', subject: 'الطعن في قرار إيقاف رخصة بناء مشروع سكني', type: 'commercial', client_role: 'plaintiff',
    client: 'شركة رواسي الخليج', parties: [], open: true, filed: '2026-07-10', najiz: null, canView: true,
  },
}

function show(over: Record<string, unknown> = {}) {
  const props = {
    auth: { user: null }, flash: {},
    hearing, previous: null, next: null,
    tasks: [{ id: 't1', title: 'إعداد مذكرة الرد', status: 'in_progress', priority: 'high', due: '2026-10-17', days: 4, assignee: 'ماجد', can: { view: true, complete: true } }],
    can: { scheduleNext: true, createTask: true },
    ...over,
  } as unknown as React.ComponentProps<typeof HearingMinutes>
  return render(<HearingMinutes {...props} />)
}

const submit = () => fireEvent.click(screen.getByRole('button', { name: /حفظ المحضر|حفظ التعديلات/ }))

describe('Hearings/Minutes', () => {
  it('names the sitting and offers the results as tiles from master data', () => {
    show()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('محضر جلسة الخميس 8 أكتوبر 2026')
    const results = screen.getByRole('radiogroup', { name: 'نتيجة الجلسة' })
    expect(within(results).getAllByRole('radio').map((r) => r.textContent)).toEqual(['تم سماع المرافعة', 'تأجيل', 'حجز للحكم', 'النطق بالحكم'])
    expect(screen.getByRole('radiogroup', { name: 'حضور الموكّل' })).toBeInTheDocument()
  })

  it('opens the next-sitting box only for a postponement, with «جدوِل الآن» on', () => {
    show()
    expect(screen.queryByRole('group', { name: 'الجلسة التالية' })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('radio', { name: 'تأجيل' }))
    const box = screen.getByRole('group', { name: 'الجلسة التالية' })
    expect(within(box).getByLabelText(/الوقت/)).toHaveValue('09:00')
    expect(within(box).getByRole('checkbox', { name: /جدوِل الجلسة التالية الآن/ })).toBeChecked()

    fireEvent.click(screen.getByRole('radio', { name: 'حجز للحكم' }))
    expect(screen.queryByRole('group', { name: 'الجلسة التالية' })).not.toBeInTheDocument()
  })

  it('sends the day and the time as typed — never an ISO instant — with the opt-ins', () => {
    show()
    fireEvent.click(screen.getByRole('radio', { name: 'تأجيل' }))
    fireEvent.change(screen.getByLabelText(/^التاريخ/), { target: { value: '2026-11-12' } })
    fireEvent.change(screen.getByLabelText(/^الوقائع/), { target: { value: 'طلبت الدائرة مذكرة.' } })
    submit()

    expect(sent.calls[0].method).toBe('post')
    expect(sent.calls[0].url).toBe('/hearings/h8/minutes')
    expect(sent.calls[0].payload).toMatchObject({
      result: 'postponed', next_hearing_at: '2026-11-12', next_time: '09:00', next_type: 'pleading',
      schedule_next: true, create_task: false, proceedings: 'طلبت الدائرة مذكرة.',
    })
  })

  it('drops the next sitting from any result that is not a postponement', () => {
    show()
    fireEvent.click(screen.getByRole('radio', { name: 'تأجيل' }))
    fireEvent.change(screen.getByLabelText(/^التاريخ/), { target: { value: '2026-11-12' } })
    fireEvent.click(screen.getByRole('radio', { name: 'تم سماع المرافعة' }))
    submit()
    expect(sent.calls[0].payload).toMatchObject({ result: 'heard', next_hearing_at: '', next_time: '', schedule_next: false })
  })

  it('offers the next-action task only once there is an action to turn into one', () => {
    show()
    const task = screen.getByRole('checkbox', { name: /أنشئ مهمة بهذا الإجراء لـماجد الحمدان/ })
    expect(task).toBeDisabled()
    expect(task.closest('label')).toHaveTextContent('تستحق بعد سبعة أيام')

    fireEvent.change(screen.getByLabelText(/الإجراء التالي/), { target: { value: 'الرد على مذكرة الأمانة' } })
    expect(task).toBeEnabled()
    fireEvent.click(task)
    fireEvent.click(screen.getByRole('radio', { name: 'تأجيل' }))
    fireEvent.change(screen.getByLabelText(/^التاريخ/), { target: { value: '2026-11-12' } })
    expect(task.closest('label')).toHaveTextContent('تستحق قبل الجلسة التالية بيومين')
    submit()
    expect(sent.calls[0].payload).toMatchObject({ create_task: true, next_action: 'الرد على مذكرة الأمانة' })
  })

  it('edits existing minutes with PUT, reading the next date back as it was saved', () => {
    show({
      hearing: { ...hearing, status: 'completed', phase: 'held', minutes: { result: 'postponed', attendance: 'present', proceedings: 'وقائع', decision: null, nextAction: null, nextDate: '2026-11-12', nextTime: '09:30', recorded: '2026-10-08' } },
      next: { id: 'h9', date: '2026-11-12', time: '09:30', days: 30, type: 'pleading', phase: 'upcoming' },
    })
    expect(screen.getByLabelText(/^التاريخ/)).toHaveValue('2026-11-12')
    expect(screen.getByLabelText(/الوقت/)).toHaveValue('09:30')
    // A next sitting is already on the calendar — correcting the minutes schedules nothing unless asked.
    expect(screen.getByRole('checkbox', { name: /جدوِل الجلسة التالية الآن/ })).not.toBeChecked()
    submit()
    expect(sent.calls[0].method).toBe('put')
  })

  it('records the date only for a viewer who may not schedule', () => {
    show({ can: { scheduleNext: false, createTask: false } })
    fireEvent.click(screen.getByRole('radio', { name: 'تأجيل' }))
    expect(screen.queryByRole('checkbox', { name: /جدوِل/ })).not.toBeInTheDocument()
    expect(screen.getByText(/يُحفظ التاريخ في المحضر/)).toBeInTheDocument()
    expect(screen.queryByRole('checkbox', { name: /أنشئ مهمة/ })).not.toBeInTheDocument()
  })
})
