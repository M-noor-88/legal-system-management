import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, it, expect, vi } from 'vitest'
import AdvisoryReportPage from '@/Pages/Reports/Advisory'

// vi.hoisted, not a plain const: vi.mock's factory is hoisted above every
// top-level statement, so a const declared here would still be in its temporal
// dead zone when the factory runs.
const { routerGet } = vi.hoisted(() => ({ routerGet: vi.fn() }))

vi.mock('@inertiajs/react', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@inertiajs/react')>()
    return {
        ...actual,
        Head: () => null,
        usePage: vi.fn(() => ({
            props: {
                auth: { user: { id: 'u-1', name: 'مدير', role: 'office_manager', is_active: true } },
                flash: {},
                lookups: {},
            },
            url: '/advisory/reports',
        })),
        router: { visit: vi.fn(), get: routerGet, post: vi.fn(), reload: vi.fn(), on: vi.fn(() => vi.fn()) },
    }
})

const report = {
    totals: {
        total: 40, unassigned: 3, open: 9, completed: 25,
        converted: 4, cancelled: 2, overdue: 6, avgDays: 7.5,
    },
    byType: [
        { type: 'contract_review', label: 'مراجعة عقد', count: 22 },
        { type: 'legal_opinion',   label: 'رأي قانوني', count: 18 },
    ],
    byStatus: [
        { status: 'completed',   label: 'منجز',        count: 25 },
        { status: 'in_progress', label: 'قيد التنفيذ', count: 9 },
    ],
    byMonth: [
        { month: '2026-06', label: 'يونيو 2026', received: 12 },
        { month: '2026-07', label: 'يوليو 2026', received: 15 },
        { month: '2026-08', label: 'أغسطس 2026', received: 13 },
    ],
    team: [
        { id: 'u-2',  name: 'المستشار فيصل', total: 20, completed: 16, overdue: 2, avgDays: 6.2 },
        { id: null,   name: 'غير مُسنَد',    total: 3,  completed: 0,  overdue: 1, avgDays: null },
    ],
    contracts: { total: 12, underReview: 2, reviewed: 1, signed: 8, expired: 1, expiringSoon: 3 },
    obligations: {
        open: 5, overdue: 1, dueSoon: 2,
        upcoming: [
            { id: 'ob-1', title: 'تجديد الرخصة التجارية', dueDate: '2026-09-01', status: 'open',    client: 'شركة الفيصلية' },
            { id: 'ob-2', title: 'الإقرار الزكوي',        dueDate: '2026-07-01', status: 'overdue', client: 'شركة الأفق' },
        ],
    },
}

const clients = [
    { id: 'c-1', name: 'مؤسسة الفيصلية', company_name: 'شركة الفيصلية للتجارة' },
    { id: 'c-2', name: 'شركة الأفق',      company_name: null },
]

const defaultProps = {
    auth: { user: { id: 'u-1', name: 'مدير', role: 'office_manager', is_active: true } },
    flash: {},
    report,
    filters: { from: '2026-01-01', to: '2026-08-05', client: null },
    clients,
} as unknown as React.ComponentProps<typeof AdvisoryReportPage>

describe('Reports/Advisory', () => {
    it('renders the four headline figures for the selected period', () => {
        render(<AdvisoryReportPage {...defaultProps} />)

        expect(screen.getByText('طلبات وردت')).toBeInTheDocument()
        // getAllByText: the total also labels the donut's centre, and asserting
        // uniqueness here would be asserting the layout rather than the figure.
        expect(screen.getAllByText('40').length).toBeGreaterThan(0)
        // Completed folds in the converted ones — both mean the work is finished.
        expect(screen.getByText('29')).toBeInTheDocument()
        expect(screen.getByText(/منها 4 تحوّلت إلى قضايا/)).toBeInTheDocument()
        expect(screen.getByText('7.5')).toBeInTheDocument()
        expect(screen.getByText('6')).toBeInTheDocument()   // overdue
    })

    /** Nothing closed is not the same fact as "closed in zero days". */
    it('shows a dash rather than a zero when nothing was completed', () => {
        render(
            <AdvisoryReportPage
                {...defaultProps}
                report={{ ...report, totals: { ...report.totals, avgDays: null } }}
            />,
        )
        expect(screen.getByText('لم يُنجز شيء بعد')).toBeInTheDocument()
    })

    it('calls out the unassigned pile with a route to the inbox', () => {
        render(<AdvisoryReportPage {...defaultProps} />)

        expect(screen.getByText(/ما زالت بلا مُسنَد إليه/)).toBeInTheDocument()
        expect(screen.getByRole('link', { name: /فتح صندوق غير المعيّنة/ }))
            .toHaveAttribute('href', '/advisory/requests?unassigned=1')
    })

    it('hides the unassigned callout when there is nothing waiting', () => {
        render(
            <AdvisoryReportPage
                {...defaultProps}
                report={{ ...report, totals: { ...report.totals, unassigned: 0 } }}
            />,
        )
        expect(screen.queryByText(/ما زالت بلا مُسنَد إليه/)).not.toBeInTheDocument()
    })

    it('renders team performance from assignment, unassigned row included', () => {
        render(<AdvisoryReportPage {...defaultProps} />)

        const table = screen.getByRole('table')
        expect(within(table).getByText('المستشار فيصل')).toBeInTheDocument()
        // The unowned pile is a row, not a dropped group.
        expect(within(table).getByText('غير مُسنَد')).toBeInTheDocument()
        expect(within(table).getByText('6.2 يوم')).toBeInTheDocument()
    })

    /**
     * The snapshot section must SAY it ignores the window — otherwise «8 موقّع»
     * reads as "signed during this period", which it is not.
     */
    it('labels contracts and obligations as a present-day snapshot', () => {
        render(<AdvisoryReportPage {...defaultProps} />)

        expect(screen.getByText('الوضع الحالي')).toBeInTheDocument()
        expect(screen.getByText(/ولا تتبع الفترة المختارة/)).toBeInTheDocument()
        expect(screen.getByText(/عقد ينتهي خلال 30 يوماً/)).toBeInTheDocument()
    })

    it('lists the nearest obligations with their company and risk', () => {
        render(<AdvisoryReportPage {...defaultProps} />)

        expect(screen.getByText('تجديد الرخصة التجارية')).toBeInTheDocument()
        expect(screen.getByText('شركة الفيصلية')).toBeInTheDocument()
        expect(screen.getByText('الإقرار الزكوي')).toBeInTheDocument()
    })

    it('renders empty states instead of broken charts when there is no data', () => {
        render(
            <AdvisoryReportPage
                {...defaultProps}
                report={{
                    ...report,
                    byType: [], byStatus: [], byMonth: [], team: [],
                    contracts: { total: 0, underReview: 0, reviewed: 0, signed: 0, expired: 0, expiringSoon: 0 },
                    obligations: { open: 0, overdue: 0, dueSoon: 0, upcoming: [] },
                }}
            />,
        )
        expect(screen.getAllByText('لا توجد بيانات').length).toBeGreaterThan(0)
        expect(screen.queryByRole('table')).not.toBeInTheDocument()
    })

    /* ── The client filter ─────────────────────────────────────────────── */

    it('carries the company through the date filter and the CSV link', () => {
        render(
            <AdvisoryReportPage
                {...defaultProps}
                filters={{ from: '2026-01-01', to: '2026-08-05', client: 'c-1' }}
            />,
        )

        // The subtitle names the scope so a filtered report is never mistaken
        // for the firm-wide one. Scoped to the paragraph: the same name is also
        // an <option> in the picker.
        expect(screen.getByText(/الطلبات القانونية وأداء الفريق — شركة الفيصلية للتجارة/))
            .toBeInTheDocument()

        const csv = screen.getByRole('link', { name: /تصدير CSV/ })
        expect(csv).toHaveAttribute('href', expect.stringContaining('client=c-1'))
        expect(csv).toHaveAttribute('href', expect.stringContaining('export=csv'))
    })

    it('navigates with client, from and to when a company is picked', async () => {
        routerGet.mockClear()
        render(<AdvisoryReportPage {...defaultProps} />)

        await userEvent.selectOptions(screen.getByLabelText('العميل'), 'c-2')

        expect(routerGet).toHaveBeenCalledWith(
            '/advisory/reports',
            { client: 'c-2', from: '2026-01-01', to: '2026-08-05' },
            expect.anything(),
        )
    })

    /** An empty string is not "no filter" to a controller that checks the value. */
    it('omits the client key entirely when the filter is cleared', async () => {
        routerGet.mockClear()
        render(
            <AdvisoryReportPage
                {...defaultProps}
                filters={{ from: '2026-01-01', to: '2026-08-05', client: 'c-1' }}
            />,
        )

        await userEvent.selectOptions(screen.getByLabelText('العميل'), '')

        expect(routerGet).toHaveBeenCalledWith(
            '/advisory/reports',
            { from: '2026-01-01', to: '2026-08-05' },
            expect.anything(),
        )
    })

    /** /reports is gated on `reports.financial` — this reader may not hold it. */
    it('points the breadcrumb at the advisory unit rather than at /reports', () => {
        render(<AdvisoryReportPage {...defaultProps} />)

        expect(screen.getByRole('link', { name: 'الإدارة القانونية للشركات' }))
            .toHaveAttribute('href', '/advisory/requests')
        expect(screen.queryByRole('link', { name: 'التقارير' })).not.toBeInTheDocument()
    })
})
