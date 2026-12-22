import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import CaseCreate from '@/Pages/Cases/Create'
import CaseEdit from '@/Pages/Cases/Edit'
import { casePayload, emptyCase, lawyerLoad } from '@/Components/domain/CaseForm'
import { opposingRole } from '@/lib/cases'
import type { ClientOption, CourtOption, LawyerOption } from '@/types/cases'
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
    router: { visit: vi.fn(), get: vi.fn(), post: vi.fn(), on: vi.fn(() => vi.fn()) },
    usePage: vi.fn(() => ({
      props: {
        auth: { user: { id: '1', name: 'مدير', role: 'x', is_active: true, permissions: {} } }, flash: {},
        lookups: {
          case_type: [{ value: 'commercial', label: 'تجارية' }, { value: 'real_estate', label: 'عقارية' }],
          client_role: [{ value: 'plaintiff', label: 'مدّعٍ' }, { value: 'defendant', label: 'مدّعى عليه' }, { value: 'third_party', label: 'طرف ثالث' }],
          party_role: [{ value: 'plaintiff', label: 'مدّعٍ' }, { value: 'defendant', label: 'مدّعى عليه' }, { value: 'third_party', label: 'طرف ثالث' }],
          party_type: [{ value: 'individual', label: 'فرد' }, { value: 'company', label: 'شركة' }, { value: 'government', label: 'جهة حكومية' }],
        },
      },
      url: '/cases/create', component: 'Cases/Create',
    })),
    useForm: statefulUseForm(React, sent),
  }
})

const clients: ClientOption[] = [
  { id: 'cl1', name: 'شركة رواسي الخليج للتطوير العقاري', type: 'company', city: 'الرياض', reg: '1010778899', phone: '0112233445', status: 'active', activeCases: 2 },
  { id: 'cl2', name: 'خالد بن فهد العتيبي', type: 'individual', city: 'الرياض', reg: null, phone: '0504455667', status: 'active', activeCases: 1 },
  { id: 'cl3', name: 'أمل بنت خالد العنزي', type: 'individual', city: 'بريدة', reg: null, phone: '0567894123', status: 'suspended', activeCases: 0 },
]
const courts: CourtOption[] = [
  { id: 1, name: 'المحكمة العامة', city: 'الرياض' },
  { id: 2, name: 'المحكمة العمالية', city: 'الدمام' },
]
const lawyers: LawyerOption[] = [
  { id: 'u1', name: 'بدر بن عبدالرحمن الغامدي', activeCases: 2, weekHearings: 1 },
  { id: 'u2', name: 'ماجد بن سليمان الحمدان', activeCases: 6, weekHearings: 2 },
]

function create(over: Record<string, unknown> = {}) {
  const props = {
    auth: { user: null }, flash: {},
    clients, courts, lawyers,
    divisions: { 1: ['الدائرة العقارية الثانية'] },
    prefill: { client_id: '' },
    can: { createClient: true, scheduleHearing: true },
    ...over,
  } as unknown as React.ComponentProps<typeof CaseCreate>
  return render(<CaseCreate {...props} />)
}

beforeEach(() => { sent.calls = [] })

describe('Cases/Create — the one case form', () => {
  it('opens on the five numbered sections with the number left to the save', () => {
    create()
    expect(screen.getByRole('heading', { level: 1, name: 'فتح قضية جديدة' })).toBeInTheDocument()
    for (const title of ['الموكّل وصفته في الدعوى', /الخصم/, 'موضوع الدعوى', 'المحكمة والقيد', 'المحامي المسؤول']) {
      expect(screen.getByRole('heading', { level: 2, name: title })).toBeInTheDocument()
    }
    // DATA-07: no predicted number.
    expect(screen.getByText('C-····')).toBeInTheDocument()
    expect(screen.getByText('يُخصَّص الرقم عند الحفظ')).toBeInTheDocument()
  })

  it('finds a client by name or registry, grouped and labelled, and offers to register one', () => {
    create()
    const box = screen.getByRole('combobox', { name: /العميل/ })
    fireEvent.focus(box)
    expect(screen.getByText('الشركات')).toBeInTheDocument()
    expect(screen.getByText('الأفراد')).toBeInTheDocument()
    expect(screen.getByText('موقوف')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /عميل غير مسجّل؟ سجّله أولاً/ })).toHaveAttribute('href', '/clients/create')

    fireEvent.change(box, { target: { value: '1010778899' } })
    const options = within(screen.getByRole('listbox')).getAllByRole('option')
    expect(options).toHaveLength(1)
    fireEvent.mouseDown(options[0])

    expect(screen.getByTestId('picked-client')).toHaveTextContent('شركة رواسي الخليج للتطوير العقاري')
    expect(screen.getByTestId('picked-client').nextElementSibling).toHaveTextContent('الرياض · سجل 1010778899 · قضيتان نشطتان')
  })

  it('arrives with the client chosen from the client file (LIT-04)', () => {
    create({ prefill: { client_id: 'cl2' } })
    expect(screen.getByTestId('picked-client')).toHaveTextContent('خالد بن فهد العتيبي')
    fireEvent.click(screen.getByRole('button', { name: 'تغيير' }))
    expect(screen.getByRole('combobox', { name: /العميل/ })).toBeInTheDocument()
  })

  it('infers the opponent’s standing from the client’s, and draws the cover in court order', () => {
    create({ prefill: { client_id: 'cl1' } })
    const standing = screen.getByLabelText('صفته') as HTMLInputElement
    expect(standing.value).toBe('مدّعى عليه')

    fireEvent.change(screen.getByLabelText('اسم الخصم'), { target: { value: 'مؤسسة الواجهة الذهبية' } })
    fireEvent.click(screen.getByRole('radio', { name: 'مدّعى عليه' }))
    expect(standing.value).toBe('مدّعٍ')

    // The cover reads «الخصم ضد موكّلنا» — the plaintiff first.
    const cover = screen.getByTestId('cover-subject').parentElement as HTMLElement
    const text = cover.textContent ?? ''
    expect(text.indexOf('مؤسسة الواجهة الذهبية')).toBeLessThan(text.indexOf('شركة رواسي الخليج للتطوير العقاري'))
  })

  it('counts the subject against its column and mirrors it on the cover (DATA-06)', () => {
    create()
    const subject = screen.getByLabelText(/موضوع القضية/) as HTMLInputElement
    expect(subject).toHaveAttribute('maxLength', '300')
    fireEvent.change(subject, { target: { value: 'دعوى إخلاء' } })
    expect(screen.getByText('10 / 300')).toBeInTheDocument()
    expect(screen.getByTestId('cover-subject')).toHaveTextContent('دعوى إخلاء')
  })

  it('groups courts by city and suggests the divisions used before', () => {
    create()
    const court = document.getElementById('cf-court-in') as HTMLSelectElement
    expect(court.querySelectorAll('optgroup')).toHaveLength(2)
    fireEvent.change(court, { target: { value: '1' } })
    expect(document.querySelector('#cf-division-list option')).toHaveAttribute('value', 'الدائرة العقارية الثانية')
    expect(screen.getByText('تقترح الدوائر المستخدمة سابقاً في المحكمة المختارة.')).toBeInTheDocument()
  })

  it('shows each lawyer with their load and sends «then=hearing» from the second button', () => {
    create({ prefill: { client_id: 'cl1' } })
    expect(screen.getByRole('radio', { name: /بدر بن عبدالرحمن الغامدي/ })).toHaveTextContent('قضيتان نشطتان · جلسة واحدة هذا الأسبوع')
    fireEvent.click(screen.getByRole('radio', { name: /ماجد بن سليمان الحمدان/ }))

    fireEvent.click(screen.getByRole('button', { name: /فتح وجدولة أول جلسة/ }))
    expect(sent.calls[0]).toMatchObject({ method: 'post', url: '/cases', payload: { client_id: 'cl1', lawyer_id: 'u2', then: 'hearing' } })
  })

  it('offers «فتح وجدولة أول جلسة» only to a user who may schedule one', () => {
    create({ can: { createClient: false, scheduleHearing: false } })
    expect(screen.queryByRole('button', { name: /فتح وجدولة أول جلسة/ })).not.toBeInTheDocument()
    fireEvent.focus(screen.getByRole('combobox', { name: /العميل/ }))
    expect(screen.queryByRole('link', { name: /سجّله أولاً/ })).not.toBeInTheDocument()
  })
})

describe('Cases/Edit — the same form, narrower', () => {
  it('names the case, fixes the client, hides the opponent, and sends neither', () => {
    const props = {
      auth: { user: null }, flash: {},
      case: {
        id: 'k6', number: 'C-0006', client: clients[0], lawyer_id: 'u1', court_id: 1, court_division: 'الدائرة العقارية الثانية',
        subject: 'دعوى إخلاء', type: 'real_estate', client_role: 'plaintiff', najiz_case_number: null, najiz_url: null,
        description: null, filed_at: '2026-05-16',
      },
      courts, lawyers, divisions: {},
    } as unknown as React.ComponentProps<typeof CaseEdit>
    render(<CaseEdit {...props} />)

    expect(screen.getByRole('heading', { level: 1, name: 'تعديل بيانات القضية C-0006' })).toBeInTheDocument()
    expect(screen.getByTestId('picked-client')).toHaveTextContent('شركة رواسي الخليج للتطوير العقاري')
    expect(screen.queryByRole('button', { name: 'تغيير' })).not.toBeInTheDocument()
    expect(screen.queryByLabelText('اسم الخصم')).not.toBeInTheDocument()
    expect((screen.getByLabelText('تاريخ القيد') as HTMLInputElement).value).toBe('2026-05-16')

    fireEvent.click(screen.getByRole('button', { name: /حفظ التعديلات/ }))
    expect(sent.calls[0].method).toBe('put')
    expect(sent.calls[0].url).toBe('/cases/k6')
    expect(sent.calls[0].payload).not.toHaveProperty('client_id')
    expect(sent.calls[0].payload).not.toHaveProperty('opponent_name')
    expect(sent.calls[0].payload).toMatchObject({ filed_at: '2026-05-16', lawyer_id: 'u1' })
    // The lawyer did not change: no transfer question.
    expect(screen.queryByRole('checkbox', { name: /انقل العمل المفتوح/ })).not.toBeInTheDocument()
  })

  it('asks whether the open work moves with the case when the lawyer changes — yes by default', () => {
    const props = {
      auth: { user: null }, flash: {},
      case: {
        id: 'k6', number: 'C-0006', client: clients[0], lawyer_id: 'u1', court_id: 1, court_division: null,
        subject: 'دعوى إخلاء', type: 'real_estate', client_role: 'plaintiff', najiz_case_number: null, najiz_url: null,
        description: null, filed_at: '2026-05-16',
      },
      courts, lawyers, divisions: {},
    } as unknown as React.ComponentProps<typeof CaseEdit>
    render(<CaseEdit {...props} />)

    fireEvent.click(screen.getByRole('radio', { name: /ماجد بن سليمان الحمدان/ }))
    const box = screen.getByRole('checkbox', { name: /انقل العمل المفتوح/ }) as HTMLInputElement
    expect(box.checked).toBe(true)

    fireEvent.click(box)
    fireEvent.click(screen.getByRole('button', { name: /حفظ التعديلات/ }))
    expect(sent.calls.at(-1)?.payload).toMatchObject({ lawyer_id: 'u2', transfer_open_work: '0' })
  })
})

describe('case form helpers', () => {
  it('opposingRole mirrors the server: a third party faces the plaintiff', () => {
    expect(opposingRole('plaintiff')).toBe('defendant')
    expect(opposingRole('defendant')).toBe('plaintiff')
    expect(opposingRole('third_party')).toBe('plaintiff')
  })

  it('casePayload keeps the opponent on create and drops it with the client on edit', () => {
    const data = { ...emptyCase('cl1'), opponent_name: 'خصم' }
    expect(casePayload(data, 'create', 'hearing')).toMatchObject({ client_id: 'cl1', opponent_name: 'خصم', then: 'hearing' })
    expect(casePayload(data, 'edit')).not.toHaveProperty('opponent_name')
    // A new case has no previous lawyer to transfer work from.
    expect(casePayload(data, 'create')).not.toHaveProperty('transfer_open_work')
    expect(casePayload(data, 'edit')).toMatchObject({ transfer_open_work: '1' })
  })

  it('lawyerLoad agrees number and noun, and stays silent without office-wide figures', () => {
    expect(lawyerLoad({ id: 'a', name: 'أ', activeCases: 6, weekHearings: 2 })).toBe('6 قضايا نشطة · جلستان هذا الأسبوع')
    expect(lawyerLoad({ id: 'a', name: 'أ', activeCases: 0, weekHearings: 0 })).toBe('لا قضايا نشطة · لا جلسات هذا الأسبوع')
    expect(lawyerLoad({ id: 'a', name: 'أ', activeCases: null, weekHearings: null })).toBeUndefined()
  })
})
