import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import ClientShow from '@/Pages/Clients/Show'
import type { ClientAbilities, ClientFileSummary, ClientIdentity } from '@/types/clients'

const company: ClientIdentity = {
  id: 'cl1', type: 'company', name: 'شركة رواسي الخليج للتطوير العقاري', contact_name: 'فهد المسؤول',
  authorized_person: 'فيصل بن سعود الراشد', national_id: null, commercial_reg: '1010778899',
  tax_number: '310556677800003', phone: '0112233445', email: 'legal@rawasi-gulf.sa', city: 'الرياض',
  status: 'active', portal_account: false, portal: false, since: '2026-05-06', notes: 'مطوّر عقاري',
}

const individual: ClientIdentity = {
  ...company, id: 'cl2', type: 'individual', name: 'خالد بن فهد العتيبي', contact_name: null,
  authorized_person: null, national_id: '1029384756', commercial_reg: null, tax_number: null, notes: null,
}

const summary: ClientFileSummary = {
  now: '2026-10-13 11:00',
  counts: { cases: { open: 1, closed: 0, total: 1 }, overdue: 1 },
  attention: [
    { kind: 'hearing', id: 'h9', case: { id: 'k8', number: 'C-0008', subject: 'الطعن في قرار إيقاف رخصة بناء' },
      date: '2026-10-08', time: '09:00', days: -5, court: 'المحكمة الإدارية · الرياض', lawyer: 'ماجد الحمدان',
      can: { view: true, addMinutes: true } },
    { kind: 'invoice', id: 'i10', number: 'INV-2026-10', label: 'الدفعة الثانية — FC-006', amount: 42500, date: '2026-09-17', days: -26 },
  ],
  openCases: [{
    id: 'k6', number: 'C-0006', subject: 'دعوى إخلاء وحدات تجارية', type: 'commercial', client_role: 'plaintiff',
    status: 'active', court: 'المحكمة العامة · الرياض', division: 'الدائرة العقارية الثانية', lawyer: 'بدر الغامدي',
    parties: [{ name: 'مؤسسة الواجهة الذهبية', role: 'defendant' }],
    last: { id: 'h1', date: '2026-08-13', result: 'postponed', decision: 'تأجيل الجلسة لإتاحة فرصة الصلح.' },
    nextAction: 'متابعة مقترح الصلح مع وكيل المستأجر',
    task: { id: 't1', title: 'متابعة مقترح الصلح', status: 'in_progress', date: '2026-10-20' },
    next: { id: 'h2', date: '2026-10-22', time: '10:30', type: 'pleading', days: 9 },
    missed: null,
  }],
  upcoming: [
    { kind: 'task', id: 't1', date: '2026-10-20', time: null, title: 'متابعة مقترح الصلح', code: 'C-0006', person: 'بدر الغامدي', priority: 'high', status: 'in_progress', href: '/tasks/t1' },
    { kind: 'hearing', id: 'h2', date: '2026-10-22', time: '10:30', title: 'دعوى إخلاء وحدات تجارية', code: 'C-0006', type: 'pleading', court: 'المحكمة العامة · الرياض', person: 'بدر الغامدي', href: '/hearings/h2' },
  ],
  access: { cases: true, hearings: true, tasks: true },
  money: { contracted: 131000, collected: 65500, remaining: 65500, contracts: 2, overdue: 42500, balance: 65500 },
}

const all: ClientAbilities = {
  update: true, createCase: true, createHearing: true, createInvoice: true, createContract: true,
  registerReceipt: true, viewCasesList: true, manageSessions: false, legalFile: true, legalRequests: false,
}
const none: ClientAbilities = Object.fromEntries(Object.keys(all).map((k) => [k, false])) as unknown as ClientAbilities

function show(over: { client?: ClientIdentity; summary?: Partial<ClientFileSummary>; can?: Partial<ClientAbilities> } = {}) {
  const props = {
    auth: { user: null }, flash: {},
    client: over.client ?? company,
    summary: { ...summary, ...over.summary },
    can: { ...all, ...over.can },
  } as unknown as React.ComponentProps<typeof ClientShow>
  return render(<ClientShow {...props} />)
}

describe('Clients/Show — the client file', () => {
  it('covers a company: trade name, signatory, registry, actions', () => {
    show()

    expect(screen.getByRole('heading', { level: 1, name: company.name })).toBeInTheDocument()
    expect(screen.getByText('ملف عميل · شركة')).toBeInTheDocument()
    expect(screen.getByText('المفوَّض بالتوقيع: فيصل بن سعود الراشد')).toBeInTheDocument()
    expect(screen.getByText('عميل منذ 6 مايو 2026')).toBeInTheDocument()
    expect(screen.getByText('1010778899')).toBeInTheDocument()
    expect(screen.getByText('310556677800003')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /قضية جديدة لهذا العميل/ })).toHaveAttribute('href', '/cases/create?client_id=cl1')
    expect(screen.getAllByRole('link', { name: /الملف القانوني/ })[0]).toHaveAttribute('href', '/advisory/companies/cl1')
    expect(screen.getByRole('link', { name: /تعديل البيانات/ })).toHaveAttribute('href', '/clients/cl1/edit')
  })

  it('covers an individual: an id instead of a registry, no legal file', () => {
    show({ client: individual, can: { legalFile: false, legalRequests: true } })

    expect(screen.getByText('ملف عميل · فرد')).toBeInTheDocument()
    expect(screen.getByText('رقم الهوية الوطنية')).toBeInTheDocument()
    expect(screen.queryByText('السجل التجاري')).not.toBeInTheDocument()
    expect(screen.queryByText(/المفوَّض بالتوقيع/)).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /^الملف القانوني$/ })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: /طلباته القانونية/ })).toHaveAttribute('href', '/advisory/requests?client_id=cl2')
  })

  it('shows nothing the viewer may not do', () => {
    show({ can: none })
    expect(screen.queryByRole('link', { name: /قضية جديدة/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /تعديل البيانات/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'تسجيل سند' })).not.toBeInTheDocument()
  })

  it('reads the portal as closed when the account exists but the client is suspended', () => {
    show({ client: { ...company, status: 'suspended', portal_account: true, portal: false } })
    expect(screen.getByText('موقوف')).toBeInTheDocument()
    expect(screen.getByText('البوابة معطّلة')).toBeInTheDocument()
  })

  it('lists what needs following up, with the right action per row', () => {
    show()
    expect(screen.getByRole('heading', { name: 'يحتاج متابعة' })).toBeInTheDocument()
    expect(screen.getByText('جلسة انقضت دون محضر')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'تسجيل المحضر' })).toHaveAttribute('href', '/hearings/h9/minutes')
    expect(screen.getByRole('link', { name: 'تسجيل سند' })).toHaveAttribute('href', '/finance/invoices/i10?receipt=1')
    expect(screen.getByText('منذ 5 أيام')).toBeInTheDocument()
  })

  it('drops the «needs attention» card entirely when there is nothing', () => {
    show({ summary: { attention: [] } })
    expect(screen.queryByRole('heading', { name: 'يحتاج متابعة' })).not.toBeInTheDocument()
  })

  it('says where each open case stands, in Gregorian dates', () => {
    show()
    expect(screen.getByText('القضايا الجارية')).toBeInTheDocument()
    expect(screen.getByText('مؤسسة الواجهة الذهبية')).toBeInTheDocument()
    expect(screen.getByText('تأجيل')).toBeInTheDocument()
    expect(screen.getByText('متابعة مقترح الصلح مع وكيل المستأجر')).toBeInTheDocument()
    expect(screen.getByText(/مرافعة · بعد 9 أيام/)).toBeInTheDocument()
    expect(document.body.textContent).not.toMatch(/[٠-٩]/)
  })

  it('lists the coming 30 days', () => {
    show()
    expect(screen.getByText('القادم لهذا العميل')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'متابعة مقترح الصلح' })).toHaveAttribute('href', '/tasks/t1')
    expect(screen.getByText(/مهمة · الثلاثاء/)).toBeInTheDocument()
  })

  it('counts tabs from the summary, and drops the finance tab without finance', () => {
    const { unmount } = show()
    expect(screen.getByRole('tab', { name: /القضايا/ })).toHaveTextContent('1')
    expect(screen.getByRole('tab', { name: /المالية/ })).toHaveTextContent('1')
    expect(screen.getByText('الملف المالي')).toBeInTheDocument()
    unmount()

    show({ summary: { money: undefined, counts: { cases: { open: 1, closed: 0, total: 1 }, overdue: null } } })
    expect(screen.queryByRole('tab', { name: /المالية/ })).not.toBeInTheDocument()
    expect(screen.queryByText('الملف المالي')).not.toBeInTheDocument()
    expect(screen.getByRole('tab', { name: /البوابة والأجهزة/ })).toBeInTheDocument()
  })

  it('opens the portal tab and explains the two gates', () => {
    show()
    fireEvent.click(screen.getByRole('tab', { name: /البوابة والأجهزة/ }))
    expect(screen.getByText('الدخول إلى البوابة معطّل')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /تفعيل البوابة من تعديل البيانات/ })).toBeInTheDocument()
    // No devices card for a viewer without clients.manageSessions.
    expect(screen.queryByText(/الأجهزة/, { selector: 'h2,h3' })).not.toBeInTheDocument()
  })
})
