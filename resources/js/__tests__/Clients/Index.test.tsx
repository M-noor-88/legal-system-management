import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { router, usePage } from '@inertiajs/react'
import ClientsIndex from '@/Pages/Clients/Index'
import type { ClientRow } from '@/types/clients'

/* setup.ts's default page carries the lookups; keep them and swap the user. */
const defaultPage = vi.mocked(usePage).getMockImplementation()!

function asUser(permissions: Record<string, 'all' | 'own'>) {
  const page = defaultPage() as unknown as { props: Record<string, unknown> & { auth: { user: object } } }
  vi.mocked(usePage).mockReturnValue({
    ...page,
    props: { ...page.props, auth: { user: { ...page.props.auth.user, permissions, is_super: false } } },
  } as unknown as ReturnType<typeof usePage>)
}

afterEach(() => {
  vi.mocked(usePage).mockImplementation(defaultPage)
  vi.mocked(router.get).mockClear()
})

const company: ClientRow = {
  id: 'c1', type: 'company', name: 'شركة رواسي الخليج للتطوير العقاري', authorized_person: 'فيصل بن سعود الراشد',
  city: 'الرياض', phone: '0112233445', email: 'legal@rawasi-gulf.sa', status: 'active', portal: false,
  since: '2026-05-06',
  cases: { active: 2, closed: 0, outcome: null },
  hearings: { next: { date: '2026-10-22', time: '10:30', days: 9 }, missed: 1 },
  balance: { total: 65500, overdue: 42500, overdueDays: -26, nextDueDays: null, partial: false },
  can: { legalFile: true },
}

const person: ClientRow = {
  id: 'p1', type: 'individual', name: 'سارة بنت علي الدوسري', authorized_person: null,
  city: 'الخبر', phone: '0547788990', email: 'sara@outlook.com', status: 'active', portal: true,
  since: '2026-09-05',
  cases: { active: 1, closed: 0, outcome: null },
  hearings: { next: { date: '2026-10-14', time: '09:30', days: 1 }, missed: 0 },
  balance: null,
  can: { legalFile: false },
}

const page = (data: ClientRow[]) => ({
  data, current_page: 1, last_page: 1, per_page: 25, total: data.length,
  from: data.length ? 1 : null, to: data.length ? data.length : null,
  prev_page_url: null, next_page_url: null, first_page_url: '', last_page_url: '', path: '/clients', links: [],
})

function props(over: Record<string, unknown> = {}) {
  return {
    auth: { user: null }, flash: {},
    clients: page([company, person]),
    filters: { search: null, type: null, status: null, city: null, quick: null, sort: 'recent', per_page: 25 },
    typeCounts: { all: 2, company: 1, individual: 1 },
    quickCounts: { active: 2, soon: 1, overdue: 1, portal: 1, suspended: 0 },
    summary: { total: 2, companies: 1, individuals: 1, withActive: 2, finance: { outstanding: 65500, clients: 1, overdue: 42500 } },
    access: { cases: true, hearings: true, finance: true },
    sorts: ['recent', 'name', 'next_hearing', 'balance'],
    cities: [{ value: 'riyadh', name: 'الرياض' }, { value: 'khobar', name: 'الخبر' }],
    statuses: [{ value: 'active', name: 'نشط' }, { value: 'inactive', name: 'غير نشط' }, { value: 'suspended', name: 'موقوف' }],
    perPageOptions: [25, 50, 100],
    ...over,
  } as unknown as React.ComponentProps<typeof ClientsIndex>
}

describe('Clients/Index — the directory', () => {
  it('shows a company by its trade name with its signatory, a person with «عميل منذ»', () => {
    render(<ClientsIndex {...props()} />)

    expect(screen.getByRole('link', { name: 'شركة رواسي الخليج للتطوير العقاري' })).toHaveAttribute('href', '/clients/c1')
    expect(screen.getByText('الرياض · المفوَّض: فيصل بن سعود الراشد')).toBeInTheDocument()
    // Gregorian month, Western digits — never Hijri, never Arabic-Indic.
    expect(screen.getByText('فرد · الخبر · عميل منذ 5 سبتمبر 2026')).toBeInTheDocument()
    expect(document.body.textContent).not.toMatch(/[٠-٩]/)
  })

  it('reads the living sentence instead of stat cards', () => {
    render(<ClientsIndex {...props()} />)
    const sub = screen.getByText(/منهم لهم قضايا نشطة/).closest('p')!
    expect(sub.textContent).toContain('عميلان — شركة واحدة وفرد واحد')
    expect(sub.textContent).toContain('65,500.00')
    expect(sub.textContent).toContain('42,500.00')
  })

  it('shows cases, the next hearing and the missed-minutes flag', () => {
    render(<ClientsIndex {...props()} />)
    expect(screen.getByText('نشطتان')).toBeInTheDocument()
    expect(screen.getByText(/الخميس 22 أكتوبر · بعد 9 أيام/)).toBeInTheDocument()
    expect(screen.getByText(/غداً · الأربعاء 14 أكتوبر/)).toBeInTheDocument()
    expect(screen.getByText('جلسة بانتظار المحضر')).toBeInTheDocument()
    expect(screen.getByText(/منذ 26 يوماً/)).toBeInTheDocument()
  })

  it('hides the balance column entirely without office-wide finance', () => {
    const noMoney = { ...company }
    delete noMoney.balance
    render(<ClientsIndex {...props({
      clients: page([noMoney]),
      access: { cases: true, hearings: true, finance: false },
      quickCounts: { active: 1, soon: 0, portal: 0, suspended: 0 },
      summary: { total: 1, companies: 1, individuals: 0, withActive: 1 },
      sorts: ['recent', 'name', 'next_hearing'],
    })} />)

    expect(screen.queryByRole('columnheader', { name: 'المستحقات' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /مستحقات متأخرة/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('option', { name: 'الأعلى مستحقات' })).not.toBeInTheDocument()
    expect(screen.queryByText(/مستحقات غير محصّلة/)).not.toBeInTheDocument()
  })

  it('offers «عميل جديد» only to a holder of clients.create (UI-08)', () => {
    asUser({ 'clients.viewAny': 'all' })
    const { unmount } = render(<ClientsIndex {...props()} />)
    expect(screen.queryByRole('link', { name: /عميل جديد/ })).not.toBeInTheDocument()
    unmount()

    asUser({ 'clients.viewAny': 'all', 'clients.create': 'all' })
    render(<ClientsIndex {...props()} />)
    expect(screen.getByRole('link', { name: /عميل جديد/ })).toHaveAttribute('href', '/clients/create')
  })

  it('applies a quick chip through the URL', () => {
    render(<ClientsIndex {...props()} />)
    fireEvent.click(screen.getByRole('button', { name: /جلسة خلال 7 أيام/ }))

    expect(router.get).toHaveBeenCalledWith('/clients', { quick: 'soon' }, expect.objectContaining({ preserveState: true, only: expect.arrayContaining(['clients', 'quickCounts']) }))
  })

  it('tells a new office apart from a filter that matched nothing', () => {
    asUser({ 'clients.viewAny': 'all', 'clients.create': 'all' })
    const empty = { clients: page([]), typeCounts: { all: 0, company: 0, individual: 0 }, summary: { total: 0, companies: 0, individuals: 0, withActive: 0 } }
    const { unmount } = render(<ClientsIndex {...props(empty)} />)
    expect(screen.getByText('لا عملاء بعد')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /تسجيل أول عميل/ })).toBeInTheDocument()
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument()
    unmount()

    render(<ClientsIndex {...props({ clients: page([]), filters: { ...props().filters, search: 'zzz' } })} />)
    expect(screen.getByText('لا عملاء مطابقون')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /مسح كل عوامل التصفية/ }))
    expect(router.get).toHaveBeenCalledWith('/clients', {}, expect.anything())
  })

  it('lists the applied filters as removable chips', () => {
    render(<ClientsIndex {...props({ filters: { ...props().filters, type: 'company', city: 'riyadh' } })} />)
    const bar = screen.getByText('مسح الكل').parentElement!
    expect(within(bar).getByText('الشركات')).toBeInTheDocument()
    fireEvent.click(within(bar).getByRole('button', { name: 'إزالة: الرياض' }))
    expect(router.get).toHaveBeenCalledWith('/clients', { type: 'company' }, expect.anything())
  })

  it('gates the row menu items by permission', () => {
    asUser({ 'clients.viewAny': 'all' })
    render(<ClientsIndex {...props({ clients: page([company]) })} />)
    fireEvent.click(screen.getByRole('button', { name: `إجراءات ${company.name}` }))

    expect(screen.getByRole('menuitem', { name: /فتح الملف/ })).toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: /الملف القانوني/ })).toBeInTheDocument()
    expect(screen.queryByRole('menuitem', { name: /قضية جديدة/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('menuitem', { name: /تعديل البيانات/ })).not.toBeInTheDocument()
  })
})
