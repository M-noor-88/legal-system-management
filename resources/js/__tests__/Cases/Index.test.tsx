import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { router, usePage } from '@inertiajs/react'
import CasesIndex from '@/Pages/Cases/Index'
import type { CaseDocketSummary, CaseFilters, CaseRow } from '@/types/cases'
import type { PaginatedData } from '@/types/models'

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

const missed: CaseRow = {
  id: 'k8', number: 'C-0008', subject: 'الطعن في قرار إيقاف رخصة بناء', type: 'commercial', client_role: 'plaintiff',
  status: 'active', outcome: null, closingNote: null, filed: '2026-07-01', closed: null,
  client: { id: 'cl1', name: 'شركة رواسي الخليج', type: 'company' },
  lawyer: { id: 'u2', name: 'ماجد الحمدان' },
  court: 'المحكمة الإدارية · الرياض', division: 'الدائرة الإدارية الرابعة',
  parties: [{ name: 'أمانة منطقة الرياض', role: 'defendant' }],
  origin: false,
  hearings: {
    next: null,
    missed: { id: 'h1', date: '2026-10-08', time: '09:00', days: -5, count: 1, can: { addMinutes: true } },
    last: { id: 'h0', date: '2026-08-24', result: 'heard', decision: null, nextAction: 'طلب مذكرة بأسباب القرار' },
  },
  can: { update: true },
}

/** Our client is the DEFENDANT here — the roll still names the plaintiff first. */
const tomorrow: CaseRow = {
  ...missed, id: 'k9', number: 'C-0009', subject: 'دعوى عمالية بمطالبة ساعات إضافية', client_role: 'defendant',
  client: { id: 'cl2', name: 'مجموعة السنابل الطبية', type: 'company' },
  parties: [{ name: 'هيفاء الزهراني', role: 'plaintiff' }, { name: 'خبير محاسبي', role: 'expert' }],
  origin: true,
  filed: '2026-09-08',
  hearings: { next: { id: 'h2', date: '2026-10-14', time: '09:30', days: 1, type: 'pleading' }, missed: null, last: null },
}

const closed: CaseRow = {
  ...missed, id: 'k5', number: 'C-0005', subject: 'الدفاع في دعوى حق خاص', status: 'closed', outcome: 'won',
  closingNote: 'صدر الحكم بعدم إدانة الموكّل.', closed: '2026-08-14',
  hearings: { next: null, missed: null, last: null }, can: { update: false },
}

const summary: CaseDocketSummary = {
  total: 12, active: 8, own: false,
  next: { date: '2026-10-14', time: '09:30', days: 1, caseId: 'k9', number: 'C-0009' },
  missed: 1,
}

const filters: CaseFilters = {
  status: 'active', search: null, type: null, lawyer_id: null, court_id: null, client_id: null,
  quick: null, mine: null, sort: 'priority', per_page: 25,
}

/** A page as Laravel sends it — `from`/`to` are null on an empty page, whatever the shared type says. */
function page(rows: CaseRow[]): PaginatedData<CaseRow> {
  return { data: rows, current_page: 1, last_page: 1, per_page: 25, total: rows.length, from: rows.length ? 1 : null, to: rows.length || null, prev_page_url: null, next_page_url: null } as unknown as PaginatedData<CaseRow>
}

function show(over: Partial<React.ComponentProps<typeof CasesIndex>> = {}) {
  const props = {
    auth: { user: null }, flash: {},
    cases: page([missed, tomorrow, closed]),
    filters,
    statusCounts: { active: 8, closed: 4, suspended: 0, all: 12 },
    quickCounts: { minutes: 1, week: 3, nosched: 1, advisory: 1 },
    summary,
    access: { own: false, hearings: true, advisory: true },
    sorts: ['priority', 'recent', 'number'],
    lawyers: [{ id: 'u1', name: 'بدر الغامدي' }, { id: 'u2', name: 'ماجد الحمدان' }],
    courts: [{ id: 1, name: 'المحكمة العامة · الرياض' }],
    clientName: null,
    perPageOptions: [25, 50, 100],
    ...over,
  } as unknown as React.ComponentProps<typeof CasesIndex>
  return render(<CasesIndex {...props} />)
}

describe('Cases/Index — the docket', () => {
  it('opens with a living sentence about the whole docket', () => {
    show()
    const sub = screen.getByText(/من أصل/).closest('p') as HTMLElement
    expect(sub).toHaveTextContent('8 قضايا نشطة من أصل 12')
    expect(sub).toHaveTextContent('أقرب جلسة غداً الساعة 09:30 في C-0009')
    expect(sub).toHaveTextContent('جلسة واحدة انقضت دون محضر')
  })

  it('says the same sentence about an own-scope viewer’s cases, and drops the lawyer controls', () => {
    show({ summary: { ...summary, own: true }, access: { own: true, hearings: true, advisory: true } })
    expect(screen.getByText(/مُسندة إليك/)).toBeInTheDocument()
    expect(screen.getByText(/بانتظار محضرك/)).toBeInTheDocument()
    expect(screen.queryByRole('combobox', { name: 'المحامي المسؤول' })).not.toBeInTheDocument()
    expect(screen.queryByRole('columnheader', { name: 'المحامي المسؤول' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /قضاياي/ })).not.toBeInTheDocument()
  })

  /**
   * ⭐ CaseService writes `active` and `closed` only. «جديدة» and «مكتملة» are
   * folded into the lenses, never offered on their own — a filter that can never
   * match reads as MISSING DATA. «معلّقة» (LIT-02) appears only while it holds rows.
   */
  it('offers lenses with honest counts, and never a status that cannot match', () => {
    const { unmount } = show()
    const tabs = screen.getAllByRole('tab').map((t) => t.textContent)
    expect(tabs).toEqual(['النشطة8', 'المغلقة4', 'الكل12'])
    expect(tabs.join()).not.toMatch(/جديدة|مكتملة|معلّقة/)
    unmount()

    show({ statusCounts: { active: 8, closed: 4, suspended: 2, all: 14 } })
    expect(screen.getByRole('tab', { name: /معلّقة/ })).toHaveTextContent('2')
  })

  it('applies a lens, a chip and «قضاياي» through the URL', () => {
    show()
    fireEvent.click(screen.getByRole('tab', { name: /المغلقة/ }))
    expect(vi.mocked(router.get).mock.calls.at(-1)?.[1]).toEqual({ status: 'closed' })

    fireEvent.click(screen.getByRole('button', { name: /جلسة بلا محضر/ }))
    expect(vi.mocked(router.get).mock.calls.at(-1)?.[1]).toEqual({ quick: 'minutes' })

    fireEvent.click(screen.getByRole('button', { name: /قضاياي/ }))
    expect(vi.mocked(router.get).mock.calls.at(-1)?.[1]).toEqual({ mine: '1' })
  })

  it('reads each row as a court roll — plaintiff first, whoever our client is', () => {
    show()
    const row = screen.getByText('دعوى عمالية بمطالبة ساعات إضافية').closest('tr') as HTMLElement
    const text = row.textContent ?? ''
    expect(text.indexOf('هيفاء الزهراني')).toBeLessThan(text.indexOf('مجموعة السنابل الطبية'))
    expect(within(row).getByText('+ خبير')).toBeInTheDocument()
    expect(within(row).getByText('نشأت من طلب قانوني')).toBeInTheDocument()
    expect(within(row).getByText(/المحكمة الإدارية · الرياض — الدائرة الإدارية الرابعة/)).toBeInTheDocument()
  })

  it('flags a sitting waiting for minutes, with the action that clears it', () => {
    show()
    const row = screen.getByText('الطعن في قرار إيقاف رخصة بناء').closest('tr') as HTMLElement
    expect(within(row).getByText('بانتظار محضر')).toBeInTheDocument()
    expect(within(row).getByText(/جلسة الخميس 8 أكتوبر/)).toBeInTheDocument()
    expect(within(row).getByRole('link', { name: 'تسجيل المحضر' })).toHaveAttribute('href', '/hearings/h1/minutes')
    expect(within(row).getByText(/الاثنين 24 أغسطس · تم سماع المرافعة/)).toBeInTheDocument()
  })

  it('tells the next sitting as a clerk would, and a case never heard by its filing date', () => {
    show()
    const row = screen.getByText('دعوى عمالية بمطالبة ساعات إضافية').closest('tr') as HTMLElement
    expect(within(row).getByText(/غداً ·/)).toHaveTextContent('غداً · 09:30')
    expect(within(row).getByText(/الأربعاء 14 أكتوبر · مرافعة/)).toBeInTheDocument()
    expect(within(row).getByText('لم تُعقد جلسات بعد')).toBeInTheDocument()
    expect(within(row).getByText('قُيّدت في 8 سبتمبر 2026')).toBeInTheDocument()
  })

  it('closes a closed case’s row with its outcome and note — in Gregorian, Western digits', () => {
    show()
    const row = screen.getByText('الدفاع في دعوى حق خاص').closest('tr') as HTMLElement
    expect(within(row).getByText('مغلقة')).toBeInTheDocument()
    expect(within(row).getByText('فوز')).toBeInTheDocument()
    expect(within(row).getByText('أُغلقت 14 أغسطس 2026')).toBeInTheDocument()
    expect(within(row).getByText('صدر الحكم بعدم إدانة الموكّل.')).toBeInTheDocument()
    expect(document.body.textContent).not.toMatch(/[٠-٩]/)
  })

  it('offers «قضية جديدة» only to a user who may open one (UI-08)', () => {
    const { unmount } = show()
    expect(screen.queryByRole('link', { name: /قضية جديدة/ })).not.toBeInTheDocument()
    unmount()

    asUser({ 'cases.create': 'all' })
    show()
    expect(screen.getByRole('link', { name: /قضية جديدة/ })).toHaveAttribute('href', '/cases/create')
  })

  it('tells a new office where to start, and a filter that matched nothing how to recover', () => {
    asUser({ 'cases.create': 'all', 'clients.create': 'all' })
    const { unmount } = show({ cases: page([]), summary: { ...summary, total: 0, active: 0, next: null, missed: 0 } })
    expect(screen.getByText('لا قضايا بعد')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /فتح أول قضية/ })).toHaveAttribute('href', '/cases/create')
    expect(screen.getByRole('link', { name: /تسجيل عميل/ })).toHaveAttribute('href', '/clients/create')
    unmount()

    show({ cases: page([]), filters: { ...filters, search: 'لا شيء' } })
    expect(screen.getByText('لا قضايا مطابقة')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /مسح كل عوامل التصفية/ }))
    expect(vi.mocked(router.get).mock.calls.at(-1)?.[1]).toEqual({})
  })

  it('names the client behind ?client_id= in the applied filters', () => {
    show({ filters: { ...filters, client_id: 'cl1' }, clientName: 'شركة رواسي الخليج' })
    expect(screen.getByText('العميل: شركة رواسي الخليج')).toBeInTheDocument()
  })
})
