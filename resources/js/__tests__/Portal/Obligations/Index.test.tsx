import { render, screen, within } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import PortalObligationsIndex from '@/Pages/Portal/Obligations/Index'
import type { PortalObligation } from '@/types/models'

vi.mock('@inertiajs/react', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@inertiajs/react')>()
    return {
        ...actual,
        Head: () => null,
        usePage: vi.fn(() => ({
            props: {
                auth: { user: null, client: { id: 'c-uuid-1', name: 'شركة الفيصلية', email: 'a@f.sa' } },
                flash: {},
                lookups: {
                    obligation_type: [{ value: 'license_renewal', label: 'تجديد رخصة', color: 'amber' }],
                },
            },
            url: '/portal/obligations',
        })),
        router: { visit: vi.fn(), get: vi.fn(), post: vi.fn(), reload: vi.fn(), on: vi.fn(() => vi.fn()) },
    }
})

function makePaginated<T>(items: T[]) {
    return {
        data:          items,
        current_page:  1,
        last_page:     1,
        per_page:      15,
        total:         items.length,
        from:          items.length ? 1 : 0,
        to:            items.length,
        prev_page_url: null,
        next_page_url: null,
    }
}

/**
 * Note the SHAPE of this fixture — it is the assertion.
 *
 * `PortalObligation` has no `notes` and no `responsible`, because the server
 * does not even select those columns on this route (ق-6). A future refactor
 * that started shipping them would have to widen this type first, which is
 * exactly the friction wanted.
 */
const obligation: PortalObligation = {
    id:         'ob-uuid-1',
    title:      'تجديد رخصة البلدية',
    type:       'license_renewal',
    due_date:   '2027-03-01',
    status:     'open',
    recurrence: 'annual',
}

const defaultProps = {
    obligations: makePaginated([obligation]),
    tab: null,
    tabCounts: { upcoming: 1, closed: 0 },
}

describe('Portal/Obligations/Index', () => {
    it('renders the deadline as the company reads it', () => {
        render(<PortalObligationsIndex {...defaultProps} />)

        expect(screen.getByText('تجديد رخصة البلدية')).toBeInTheDocument()
        expect(screen.getByText('تجديد رخصة')).toBeInTheDocument()
        expect(screen.getByText('سنوي')).toBeInTheDocument()
    })

    it('folds the four internal statuses into the two the company cares about', () => {
        render(<PortalObligationsIndex {...defaultProps} />)

        const tabs = screen.getByRole('tablist', { name: 'حالة الالتزامات' })

        expect(within(tabs).getByRole('tab', { name: /قادمة/ })).toBeInTheDocument()
        expect(within(tabs).getByRole('tab', { name: /منتهية/ })).toBeInTheDocument()
    })

    it('marks an overdue deadline', () => {
        render(
            <PortalObligationsIndex
                {...defaultProps}
                obligations={makePaginated([{ ...obligation, due_date: '2020-01-01', status: 'overdue' }])}
            />,
        )

        expect(screen.getByText('متأخر')).toBeInTheDocument()
        expect(screen.getByText(/فات موعده منذ/)).toBeInTheDocument()
    })

    /** Read only: the office acts on these, the company watches them. */
    it('offers the company no action on its deadlines', () => {
        render(<PortalObligationsIndex {...defaultProps} />)

        expect(screen.queryByRole('button', { name: /إغلاق/ })).not.toBeInTheDocument()
        expect(screen.queryByRole('link', { name: /تعديل/ })).not.toBeInTheDocument()
    })

    it('shows the right emptiness for a filtered tab and for none at all', () => {
        const { unmount } = render(
            <PortalObligationsIndex {...defaultProps} obligations={makePaginated([])} tab="closed" />,
        )
        expect(screen.getByText('لا التزامات في هذا القسم')).toBeInTheDocument()
        unmount()

        render(<PortalObligationsIndex {...defaultProps} obligations={makePaginated([])} tab={null} />)
        expect(screen.getByText('لا التزامات مسجّلة')).toBeInTheDocument()
    })

    it('addresses the company in the plural, like the rest of the portal', () => {
        render(<PortalObligationsIndex {...defaultProps} />)

        expect(screen.getByText(/يتابعها المكتب نيابةً عنكم/)).toBeInTheDocument()
    })
})
