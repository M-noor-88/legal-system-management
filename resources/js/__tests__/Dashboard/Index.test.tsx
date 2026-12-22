import { render, screen, fireEvent, within } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { router, usePage } from '@inertiajs/react'
import DashboardIndex from '@/Pages/Dashboard/Index'
import type { DashboardData } from '@/Components/dashboard/types'

/**
 * The dashboard page renders what DashboardService sends and nothing else: a
 * section that arrives null is absent, figures keep Western digits, counts
 * agree with their nouns, and paging the week reloads only `docket`.
 */

const base: DashboardData = {
  today: '2026-10-13',
  generatedAt: '10:42',
  firstName: 'سلطان',
  access: { cases: 'all', hearings: 'all', tasks: 'all', finance: true, requests: 'all', obligations: 'all', contracts: 'all', assign: true, approve: true },
  kpis: {
    cases: { active: 8, total: 12, closed: 4 },
    hearings: { next7: 3, nearest: { date: '2026-10-14', time: '09:30' } },
    tasks: { open: 25, overdue: 2, dueToday: 1 },
    revenue: { month: 21150, previous: 19049.99, changePct: 11, monthKey: '2026-10', previousKey: '2026-09' },
    receivables: { outstanding: 96000.01, overdueAmount: 80000, overdueCount: 4 },
    requests: { open: 10, underReview: 2, pendingClient: 1, unassigned: 2 },
  },
  attention: [
    {
      key: 'hearings_without_minutes', group: 'lit', tone: 'danger', icon: 'gavel', kind: 'جلسة انقضت دون محضر', count: 1,
      code: 'C-0008', title: 'الطعن في قرار إيقاف رخصة بناء', date: '2026-10-11', time: '09:00', days: -2,
      meta: ['المحكمة الإدارية · الرياض', 'ماجد الحمدان'], href: '/hearings/h1',
      action: { label: 'تسجيل المحضر', href: '/hearings/h1/minutes' }, moreHref: '/hearings?status=scheduled',
    },
    {
      key: 'overdue_invoices', group: 'fin', tone: 'danger', icon: 'receipt', kind: 'فاتورة تجاوزت استحقاقها', count: 4,
      code: 'INV-2026-07', title: 'شركة رواسي الخليج', date: '2026-09-02', time: null, days: -41, amount: 42500,
      meta: [], href: '/finance/invoices/i1', action: { label: 'فتح الفاتورة', href: '/finance/invoices/i1' },
      moreHref: '/finance/invoices?status=overdue',
    },
  ],
  docket: {
    weekStart: '2026-10-11',
    weekEnd: '2026-10-17',
    days: [
      { date: '2026-10-11', hearings: [], tasks: [] },
      { date: '2026-10-12', hearings: [], tasks: [] },
      { date: '2026-10-13', hearings: [], tasks: [{ id: 't1', title: 'الرد على اعتراض الوارث', caseNo: 'C-0007', assignee: 'بدر الغامدي', priority: 'عالية', status: { label: 'قيد التنفيذ', tone: 'info' } }] },
      { date: '2026-10-14', hearings: [{ id: 'h2', time: '09:30', type: 'مرافعة', caseNo: 'C-0007', title: 'دعوى قسمة تركة عقارية', court: 'محكمة الأحوال الشخصية · الرياض', division: 'الدائرة الثالثة', lawyer: 'بدر الغامدي', status: { label: 'قادمة', tone: 'info' } }], tasks: [] },
      { date: '2026-10-15', hearings: [], tasks: [] },
      { date: '2026-10-16', hearings: [], tasks: [] },
      { date: '2026-10-17', hearings: [], tasks: [] },
    ],
  },
  recentCases: [
    { id: 'c1', caseNumber: 'C-0012', subject: 'مطالبة مورّد الخرسانة الجاهزة', client: 'مؤسسة البيان', type: 'تجارية', court: 'المحكمة التجارية · الرياض', lawyer: 'بدر الغامدي', filedAt: '2026-09-30', status: { value: 'active', label: 'نشطة' }, sourceRequest: 'LR-0006' },
  ],
  caseTypes: [{ label: 'تجارية', value: 4 }, { label: 'عمالية', value: 3 }, { label: 'جزائية', value: 5 }],
  tasksByPriority: { items: [{ key: 'high', label: 'عالية', value: 12 }, { key: 'medium', label: 'متوسطة', value: 9 }, { key: 'low', label: 'منخفضة', value: 4 }], overdue: 2 },
  finance: {
    months: [
      { key: '2026-05', collected: 9775, invoiced: 11500 }, { key: '2026-06', collected: 18400, invoiced: 23000 },
      { key: '2026-07', collected: 17250, invoiced: 13800 }, { key: '2026-08', collected: 4600, invoiced: 9200 },
      { key: '2026-09', collected: 19049.99, invoiced: 34500 }, { key: '2026-10', collected: 21150, invoiced: 25875 },
    ],
    collected: 21150, invoiced: 25875, sixMonths: 90224.99,
    aging: { total: 96000.01, notDue: 16000.01, d1_30: 37500, d31_60: 42500, d61_90: 0, d90Plus: 0 },
    topBalances: [{ clientId: 'k1', client: 'شركة رواسي الخليج', balance: 42500, invoices: 1, invoiceId: 'i1', invoiceNumber: 'INV-2026-07', status: 'متأخرة', dueDays: -41 }],
    receipts: [{ id: 'r1', invoiceId: 'i9', number: 'REC-2026-14', client: 'مجموعة السنابل الطبية', amount: 15000, method: 'تحويل بنكي', paidAt: '2026-10-09' }],
  },
  advisory: {
    pipeline: { new: 2, in_progress: 5, under_review: 2, pending_client: 1 },
    unassigned: 2, obligations30: 2, contracts60: 1,
    upcoming: [{ kind: 'obligation', title: 'سداد رسوم الضمان الصحي', client: 'مجموعة السنابل الطبية', date: '2026-10-11', days: -2, href: '/advisory/obligations/o1' }],
  },
  team: [{ userId: 'u1', name: 'ماجد الحمدان', activeCases: 4, hearings7: 2, openTasks: 8, overdueTasks: 1 }],
  onboarding: null,
}

function mount(overrides: Partial<DashboardData> = {}) {
  const props = { ...base, ...overrides, auth: { user: null }, flash: {} } as unknown as React.ComponentProps<typeof DashboardIndex>
  return render(<DashboardIndex {...props} />)
}

function asSuper() {
  vi.mocked(usePage).mockReturnValue({
    props: { auth: { user: { id: '1', name: 'سلطان بن ناصر', email: 'a@b.sa', role: 'system_admin', role_label: 'مدير النظام', is_active: true, is_super: true, permissions: {} } }, flash: {}, features: {}, unreadCount: 0 },
    url: '/dashboard', component: 'Dashboard/Index', version: null, scrollRegions: [], rememberedState: {},
  } as unknown as ReturnType<typeof usePage>)
}

// setup.ts's default page (a user with no permissions); asSuper() replaces it.
const defaultPage = vi.mocked(usePage).getMockImplementation()

describe('Dashboard/Index', () => {
  beforeEach(() => {
    if (defaultPage) vi.mocked(usePage).mockImplementation(defaultPage)
    vi.mocked(router.get).mockClear()
    window.localStorage.clear()
  })

  it('summarises only what needs attention, with correct number–noun agreement', () => {
    mount()
    expect(screen.getByRole('heading', { level: 1, name: 'لوحة التحكم' })).toBeInTheDocument()
    expect(screen.getByText('3 جلسات')).toBeInTheDocument()
    expect(screen.getByText('مهمتان متأخرتان')).toBeInTheDocument()
    expect(screen.getByText('4 فواتير تجاوزت استحقاقها')).toBeInTheDocument()
  })

  it('renders the headline figures with Western digits', () => {
    mount()
    const strip = screen.getByRole('list', { name: 'المؤشرات الرئيسية' })
    expect(within(strip).getByText('القضايا النشطة')).toBeInTheDocument()
    expect(within(strip).getByText('25')).toBeInTheDocument()
    expect(within(strip).getByText('21,150.00')).toBeInTheDocument()
    expect(within(strip).getByText('96,000.01')).toBeInTheDocument()
    expect(within(strip).getByText('تحصيل أكتوبر')).toBeInTheDocument()
  })

  it('labels the figures as the user’s own under an own scope', () => {
    mount({ access: { ...base.access, cases: 'own', tasks: 'own', requests: 'own' } })
    expect(screen.getByText('قضاياي النشطة')).toBeInTheDocument()
    expect(screen.getByText('مهامي المفتوحة')).toBeInTheDocument()
    expect(screen.getByText('طلباتي المفتوحة')).toBeInTheDocument()
  })

  it('leaves out every section the server did not send', () => {
    mount({
      kpis: { ...base.kpis, revenue: null, receivables: null, requests: null },
      finance: null, advisory: null, team: null,
    })
    expect(screen.queryByText('التحصيل والمستحقات')).not.toBeInTheDocument()
    expect(screen.queryByText('عبء العمل على الفريق')).not.toBeInTheDocument()
    expect(screen.queryByText('الإدارة القانونية للشركات')).not.toBeInTheDocument()
    expect(screen.queryByText('آخر المقبوضات')).not.toBeInTheDocument()
    expect(screen.queryByText('مستحقات غير محصّلة')).not.toBeInTheDocument()
  })

  it('lists what needs action and filters it by section', () => {
    mount()
    expect(screen.getByText('جلسة انقضت دون محضر')).toBeInTheDocument()
    expect(screen.getByText('فاتورة تجاوزت استحقاقها')).toBeInTheDocument()
    expect(screen.getByText('قبل يومين')).toBeInTheDocument()
    expect(screen.getByText('منذ 41 يوماً')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'تسجيل المحضر' })).toHaveAttribute('href', '/hearings/h1/minutes')

    fireEvent.click(screen.getByRole('tab', { name: /المالية/ }))
    expect(screen.queryByText('جلسة انقضت دون محضر')).not.toBeInTheDocument()
    expect(screen.getByText('فاتورة تجاوزت استحقاقها')).toBeInTheDocument()
  })

  it('says so when nothing needs action', () => {
    mount({ attention: [] })
    expect(screen.getByText('لا شيء بانتظار إجراء')).toBeInTheDocument()
  })

  it('opens today in the court week and switches days', () => {
    mount()
    expect(screen.getByText('11 – 17 أكتوبر 2026')).toBeInTheDocument()
    expect(screen.getByText('الرد على اعتراض الوارث')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /الأربعاء 14 أكتوبر 2026/ }))
    expect(screen.getByText('دعوى قسمة تركة عقارية')).toBeInTheDocument()
    expect(screen.queryByText('الرد على اعتراض الوارث')).not.toBeInTheDocument()
  })

  it('pages the week with a partial reload of the docket only', () => {
    mount()
    fireEvent.click(screen.getByRole('button', { name: 'الأسبوع التالي' }))
    expect(router.get).toHaveBeenCalledWith(
      '/dashboard',
      { week: '2026-10-18' },
      expect.objectContaining({ only: ['docket'], preserveState: true, preserveScroll: true }),
    )
  })

  it('keeps a count and its share apart in the case-type breakdown', () => {
    mount()
    // The legend once glued «3» and «25%» into «325%».
    const card = screen.getByRole('region', { name: 'القضايا حسب النوع' })
    // One LTR-isolated run, with a separator between the two numbers.
    expect(within(card).getByText((_, el) => el?.getAttribute('dir') === 'ltr' && el.textContent === '4 · 33%')).toBeInTheDocument()
  })

  it('shows the setup checklist for an empty office', () => {
    asSuper()
    mount({ onboarding: { steps: [
      { key: 'office', done: true, href: '/settings' },
      { key: 'users', done: false, href: '/users/create' },
      { key: 'clients', done: false, href: '/clients/create' },
      { key: 'cases', done: false, href: '/cases/create' },
      { key: 'invoices', done: false, href: '/finance/invoices/create' },
    ] } })
    expect(screen.getByText('تجهيز المكتب')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'تسجيل عميل' })).toHaveAttribute('href', '/clients/create')
    expect(screen.getByRole('progressbar', { name: 'تقدّم تجهيز المكتب' })).toHaveAttribute('aria-valuenow', '1')
  })

  it('links the figures to their lists only for a user who may open them', () => {
    mount()
    expect(screen.queryByRole('link', { name: /القضايا النشطة/ })).not.toBeInTheDocument()

    asSuper()
    mount()
    expect(screen.getAllByRole('link', { name: /القضايا النشطة/ })[0]).toHaveAttribute('href', '/cases')
  })
})
