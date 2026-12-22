import { render, screen, within } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import ObligationsIndex from '@/Pages/Advisory/Obligations/Index'
import type { Obligation } from '@/types/models'

vi.mock('@inertiajs/react', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@inertiajs/react')>()
    return {
        ...actual,
        Head: () => null,
        usePage: vi.fn(() => ({
            props: {
                auth: { user: { id: 'u-uuid-1', name: 'مدير', role: 'office_manager', is_active: true } },
                flash: {},
                lookups: {
                    obligation_type: [
                        { value: 'license_renewal',  label: 'تجديد رخصة', color: 'amber' },
                        { value: 'contract_renewal', label: 'تجديد عقد',  color: 'violet' },
                    ],
                },
            },
            url: '/advisory/obligations',
        })),
        router: { visit: vi.fn(), get: vi.fn(), post: vi.fn(), reload: vi.fn(), on: vi.fn(() => vi.fn()) },
    }
})

function makePaginated<T>(items: T[]) {
    return {
        data:          items,
        current_page:  1,
        last_page:     1,
        per_page:      25,
        total:         items.length,
        from:          items.length ? 1 : 0,
        to:            items.length,
        prev_page_url: null,
        next_page_url: null,
    }
}

const annual: Obligation = {
    id:                   'ob-uuid-1',
    client_id:            'c-uuid-1',
    advisory_contract_id: null,
    responsible_user_id:  'u-uuid-2',
    title:                'تجديد رخصة البلدية',
    type:                 'license_renewal',
    due_date:             '2027-03-01',
    status:               'open',
    reminder_days:        7,
    recurrence:           'annual',
    recurrence_until:     null,
    completed_at:         null,
    notes:                null,
    created_at:           '2026-01-05T09:00:00.000000Z',
    client:               { id: 'c-uuid-1', name: 'الفيصلية', company_name: 'شركة الفيصلية القابضة', type: 'company' },
    responsible:          { id: 'u-uuid-2', name: 'فيصل المحامي' },
    can:                  { update: true, complete: true, cancel: true },
}

const authUser = {
    id: 'u-uuid-1',
    name: 'مدير',
    email: 'a@b.sa',
    role: 'office_manager' as const,
    is_active: true,
    avatar_path: null,
    must_change_password: false,
    last_login_at: null,
    created_at: '2026-06-01',
    updated_at: '2026-06-01',
}

const defaultProps = {
    auth: { user: authUser },
    flash: {},
    obligations: makePaginated([annual]),
    filters: {
        search: null, bucket: null, client_id: null, type: null,
        responsible: null, focus: null,
        sort: 'due_date', dir: 'asc' as const, per_page: 25,
    },
    bucketCounts: { all: 1, overdue: 0, week: 0, month: 0, later: 1, done: 0 },
    stats: { live: 1, overdue: 0, thisWeek: 0, noOwner: 0 },
    perPageOptions: [15, 25, 50],
    canCreate: true,
}

describe('Advisory/Obligations/Index', () => {
    it('renders an obligation with its company and responsible officer', () => {
        render(<ObligationsIndex {...defaultProps} />)

        expect(screen.getByText('تجديد رخصة البلدية')).toBeInTheDocument()
        expect(screen.getByText('شركة الفيصلية القابضة')).toBeInTheDocument()
        expect(screen.getByText('فيصل المحامي')).toBeInTheDocument()
    })

    /**
     * The navigation is by DATE, not by status. «مفتوح» tells a reader nothing
     * a due date does not tell them better — what they came to find out is what
     * is late and what lands this week.
     */
    it('navigates by date bucket rather than by status', () => {
        render(<ObligationsIndex {...defaultProps} />)

        const tabs = screen.getByRole('tablist', { name: 'تصفية حسب موعد الاستحقاق' })

        for (const label of ['متأخرة', 'هذا الأسبوع', 'هذا الشهر', 'لاحقاً', 'منتهية']) {
            expect(within(tabs).getByRole('tab', { name: new RegExp(label) })).toBeInTheDocument()
        }
    })

    it('shows the recurrence so nobody is surprised by next year appearing', () => {
        render(<ObligationsIndex {...defaultProps} />)

        expect(screen.getByText('سنوي')).toBeInTheDocument()
    })

    /**
     * ⭐ An obligation nobody owns is invisible to every scope-'own' user — the
     * same silent gap D-04 built three layers around for unassigned requests.
     * The figure is how a manager finds it.
     */
    it('surfaces obligations nobody will be chased about', () => {
        render(
            <ObligationsIndex
                {...defaultProps}
                obligations={makePaginated([{ ...annual, responsible_user_id: null, responsible: null }])}
                stats={{ live: 1, overdue: 0, thisWeek: 0, noOwner: 1 }}
            />,
        )

        expect(screen.getByRole('button', { name: /بلا مسؤول/ })).toBeInTheDocument()
        // …and the row itself says so rather than showing an empty cell.
        const table = screen.getByRole('table')
        expect(within(table).getByText('بلا مسؤول')).toBeInTheDocument()
    })

    it('marks an overdue obligation in the list', () => {
        render(
            <ObligationsIndex
                {...defaultProps}
                obligations={makePaginated([{ ...annual, due_date: '2020-01-01', status: 'overdue' }])}
            />,
        )

        expect(screen.getByText('متأخر')).toBeInTheDocument()
    })

    it('offers close and edit only with the abilities', () => {
        render(<ObligationsIndex {...defaultProps} />)
        expect(screen.getByRole('button', { name: /إغلاق الالتزام/ })).toBeInTheDocument()
        expect(screen.getByRole('link', { name: /تعديل الالتزام/ })).toBeInTheDocument()
    })

    it('withholds every action from a viewer who may only read', () => {
        render(
            <ObligationsIndex
                {...defaultProps}
                obligations={makePaginated([{ ...annual, can: { update: false, complete: false, cancel: false } }])}
                canCreate={false}
            />,
        )

        expect(screen.queryByRole('button', { name: /إغلاق الالتزام/ })).not.toBeInTheDocument()
        expect(screen.queryByRole('link', { name: /تعديل الالتزام/ })).not.toBeInTheDocument()
        expect(screen.queryByRole('link', { name: /التزام جديد/ })).not.toBeInTheDocument()
    })

    it('offers the empty state with the create action', () => {
        render(<ObligationsIndex {...defaultProps} obligations={makePaginated([])} />)

        expect(screen.getByText('لا التزامات مسجّلة بعد')).toBeInTheDocument()
        expect(screen.getByRole('link', { name: /تسجيل التزام/ })).toBeInTheDocument()
    })

    it('distinguishes an empty bucket from an empty register', () => {
        render(
            <ObligationsIndex
                {...defaultProps}
                obligations={makePaginated([])}
                filters={{ ...defaultProps.filters, bucket: 'overdue' }}
            />,
        )

        expect(screen.getByText('لا التزامات في هذا القسم')).toBeInTheDocument()
    })

    /** How a reminder notification lands on the row it is about. */
    it('shows a removable chip when narrowed to a single obligation', () => {
        render(
            <ObligationsIndex
                {...defaultProps}
                filters={{ ...defaultProps.filters, focus: 'ob-uuid-1' }}
            />,
        )

        expect(screen.getByText('التزام محدَّد')).toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'إزالة التزام محدَّد' })).toBeInTheDocument()
    })
})
