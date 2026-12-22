import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { router } from '@inertiajs/react'
import HearingCreate from '@/Pages/Hearings/Create'
import HearingEdit from '@/Pages/Hearings/Edit'
import { hearingPayload, emptyHearing } from '@/Components/domain/HearingForm'
import { REMINDER_OPTIONS } from '@/lib/reminders'
import type { CourtOption } from '@/types/cases'
import type { HearingCaseOption } from '@/types/hearings'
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
          hearing_type: [
            { value: 'preliminary', label: 'تمهيدية' }, { value: 'pleading', label: 'مرافعة' }, { value: 'judgment', label: 'نطق بالحكم' },
            { value: 'appeal', label: 'استئناف' }, { value: 'execution', label: 'تنفيذ' },
          ],
          party_role: [{ value: 'plaintiff', label: 'مدّعٍ' }, { value: 'defendant', label: 'مدّعى عليه' }],
          client_role: [{ value: 'plaintiff', label: 'مدّعٍ' }, { value: 'defendant', label: 'مدّعى عليه' }],
        },
      },
      url: '/hearings/create', component: 'Hearings/Create',
    })),
    useForm: statefulUseForm(React, sent),
  }
})

beforeEach(() => {
  sent.calls.length = 0
  vi.mocked(router.reload).mockClear()
})

const courts: CourtOption[] = [
  { id: 1, name: 'المحكمة الإدارية', city: 'الرياض' },
  { id: 2, name: 'المحكمة العمالية', city: 'الدمام' },
]
const lawyers = [
  { id: 'u1', name: 'بدر بن عبدالرحمن الغامدي' },
  { id: 'u2', name: 'ماجد بن سليمان الحمدان' },
]
const c8: HearingCaseOption = {
  id: 'k8', number: 'C-0008', subject: 'الطعن في قرار إيقاف رخصة بناء مشروع سكني', client: 'شركة رواسي الخليج للتطوير العقاري',
  clientType: 'company', client_role: 'plaintiff',
  parties: [{ name: 'شركة رواسي الخليج للتطوير العقاري', role: 'plaintiff' }, { name: 'أمانة منطقة الرياض', role: 'defendant' }],
  court_id: 1, division: 'الدائرة الإدارية الرابعة', lawyer_id: 'u2', filed: '2026-07-10',
  last: { id: 'h8', date: '2026-10-08', time: '09:00', phase: 'missing' },
  missed: { id: 'h8', date: '2026-10-08', time: '09:00', can: { addMinutes: true } },
}
const c11: HearingCaseOption = {
  ...c8, id: 'k11', number: 'C-0011', subject: 'دعوى إنهاء غير مشروع لعقد العمل', client: 'سارة بنت علي الدوسري', clientType: 'individual',
  court_id: 2, division: 'الدائرة العمالية الثانية', lawyer_id: 'u1', last: null, missed: null,
}

function create(over: Record<string, unknown> = {}) {
  const props = {
    auth: { user: null }, flash: {},
    cases: [c8, c11], courts, lawyers, prefill: { case_id: '' },
    ...over,
  } as unknown as React.ComponentProps<typeof HearingCreate>
  return render(<HearingCreate {...props} />)
}

const value = (label: RegExp) => (screen.getByLabelText(label) as HTMLInputElement | HTMLSelectElement).value

describe('Hearings/Create — one form, filled from the case', () => {
  it('prefills the case from ?case_id= and fills the court, division and lawyer from it (LIT-18)', () => {
    create({ prefill: { case_id: 'k8' } })
    expect(screen.getByTestId('picked-case')).toHaveTextContent('C-0008')
    expect(value(/^المحكمة/)).toBe('1')
    expect(value(/^الدائرة/)).toBe('الدائرة الإدارية الرابعة')
    expect(value(/المحامي الحاضر/)).toBe('u2')
    expect(screen.getByRole('option', { name: 'ماجد بن سليمان الحمدان — محامي القضية' })).toBeInTheDocument()
  })

  it('fills from a picked case, and every filled field stays changeable', () => {
    create()
    fireEvent.change(screen.getByRole('combobox', { name: /القضية/ }), { target: { value: 'إنهاء' } })
    const option = screen.getAllByRole('option').find((o) => o.textContent?.includes('دعوى إنهاء غير مشروع')) as HTMLElement
    fireEvent.mouseDown(option)

    expect(screen.getByTestId('picked-case')).toHaveTextContent('C-0011')
    expect(value(/^المحكمة/)).toBe('2')
    expect(value(/المحامي الحاضر/)).toBe('u1')

    fireEvent.change(screen.getByLabelText(/المحامي الحاضر/), { target: { value: 'u2' } })
    expect(value(/المحامي الحاضر/)).toBe('u2')
  })

  it('warns when the case still waits for minutes, and links to them', () => {
    create({ prefill: { case_id: 'k8' } })
    const warning = screen.getByText(/لهذه القضية جلسة سابقة بلا محضر/).closest('[role="status"]') as HTMLElement
    expect(within(warning).getByRole('link', { name: 'سجّل محضرها' })).toHaveAttribute('href', '/hearings/h8/minutes')
  })

  it('names the day under the date, and warns of the courts’ weekend without blocking', () => {
    create({ prefill: { case_id: 'k8' } })
    fireEvent.change(screen.getByLabelText(/^التاريخ/), { target: { value: '2026-10-29' } })
    expect(screen.getByText(/الخميس 29 أكتوبر 2026/)).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText(/^التاريخ/), { target: { value: '2026-10-30' } })
    expect(screen.getByText('الجمعة عطلة المحاكم — هل تقصد الأحد التالي؟')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /جدولة الجلسة/ })).toBeEnabled()
  })

  it('offers the unified reminder lead times and says when the reminder arrives (LIT-17)', () => {
    create({ prefill: { case_id: 'k8' } })
    const group = screen.getByRole('radiogroup', { name: 'موعد التذكير' })
    expect(within(group).getAllByRole('radio').map((r) => r.textContent)).toEqual(['في يومها', 'قبل يوم', 'قبل يومين', 'قبل 3 أيام', 'قبل أسبوع', 'قبل أسبوعين'])
    expect(REMINDER_OPTIONS.map((o) => o.value)).toEqual([0, 1, 2, 3, 7, 14])
    expect(within(group).getByRole('radio', { name: 'قبل يوم' })).toHaveAttribute('aria-checked', 'true')

    fireEvent.change(screen.getByLabelText(/^التاريخ/), { target: { value: '2026-10-29' } })
    expect(screen.getByText(/يصل التذكير الأربعاء 28 أكتوبر الساعة/)).toHaveTextContent('08:00')
    fireEvent.click(within(group).getByRole('radio', { name: 'قبل أسبوع' }))
    expect(screen.getByText(/يصل التذكير الخميس 22 أكتوبر/)).toBeInTheDocument()
  })

  it('asks for the lawyer’s day when the date or the lawyer changes, and flags another city', async () => {
    const { rerender } = create({ prefill: { case_id: 'k8' } })
    fireEvent.change(screen.getByLabelText(/^التاريخ/), { target: { value: '2026-10-29' } })

    await waitFor(() => expect(router.reload).toHaveBeenCalledWith(expect.objectContaining({
      only: ['dayLoad'], data: { date: '2026-10-29', lawyer_id: 'u2' },
    })))

    rerender(<HearingCreate {...({
      auth: { user: null }, flash: {}, cases: [c8, c11], courts, lawyers, prefill: { case_id: 'k8' },
      dayLoad: [{ id: 'x', time: '09:30', number: 'C-0009', court: 'المحكمة العمالية · جدة', city: 'جدة' }],
    } as unknown as React.ComponentProps<typeof HearingCreate>)} />)

    const box = screen.getByText(/جدول ماجد الحمدان يوم الخميس 29 أكتوبر/).closest('[aria-live]') as HTMLElement
    expect(box).toHaveTextContent('C-0009')
    expect(box).toHaveTextContent('مدينة أخرى · الفارق 30 دقيقة')
  })

  it('sends one scheduled_at in office time — never a date and a time apart, never an ISO instant', () => {
    create({ prefill: { case_id: 'k8' } })
    fireEvent.change(screen.getByLabelText(/^التاريخ/), { target: { value: '2026-10-29' } })
    fireEvent.click(screen.getByRole('radio', { name: 'مرافعة' }))
    fireEvent.click(screen.getByRole('button', { name: /جدولة الجلسة/ }))

    expect(sent.calls[0]).toMatchObject({ method: 'post', url: '/hearings' })
    expect(sent.calls[0].payload).toMatchObject({
      case_id: 'k8', lawyer_id: 'u2', court_id: '1', type: 'pleading', reminder_days: 1, scheduled_at: '2026-10-29 10:00',
    })
    expect(sent.calls[0].payload).not.toHaveProperty('date')
    expect(sent.calls[0].payload).not.toHaveProperty('time')
  })

  it('composes the payload without the case on edit', () => {
    const data = { ...emptyHearing(c8, ['u2']), date: '2026-10-29', time: '09:30' }
    expect(hearingPayload(data, 'edit')).not.toHaveProperty('case_id')
    expect(hearingPayload(data, 'create')).toMatchObject({ case_id: 'k8', scheduled_at: '2026-10-29 09:30' })
  })
})

describe('Hearings/Edit', () => {
  it('shows the case instead of choosing it, keeps an older lead time, and saves with PUT', () => {
    render(<HearingEdit {...({
      auth: { user: null }, flash: {},
      hearing: { id: 'h9', lawyer_id: 'u2', court_id: 1, court_division: 'الدائرة الإدارية الرابعة', type: 'pleading', date: '2026-10-29', time: '09:30', reminder_days: 5, notes: null, status: 'scheduled' },
      case: { ...c8, last: null, missed: null }, courts, lawyers,
    } as unknown as React.ComponentProps<typeof HearingEdit>)} />)

    expect(screen.getByTestId('picked-case')).toHaveTextContent('C-0008')
    expect(screen.queryByRole('button', { name: 'تغيير' })).not.toBeInTheDocument()
    expect(value(/^التاريخ/)).toBe('2026-10-29')
    expect(value(/الوقت/)).toBe('09:30')
    expect(screen.getByRole('radio', { name: 'قبل 5 أيام' })).toHaveAttribute('aria-checked', 'true')

    fireEvent.click(screen.getByRole('button', { name: /حفظ التعديلات/ }))
    expect(sent.calls[0]).toMatchObject({ method: 'put', url: '/hearings/h9' })
    expect(sent.calls[0].payload).toMatchObject({ scheduled_at: '2026-10-29 09:30', reminder_days: 5 })
  })
})
