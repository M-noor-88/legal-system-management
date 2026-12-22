import { render, screen, within, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import PortalRequestsIndex from '@/Pages/Portal/Requests/Index'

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
                    legal_request_type: [
                        { value: 'legal_opinion',   label: 'رأي قانوني',   color: 'emerald' },
                        { value: 'contract_review', label: 'مراجعة عقد',   color: 'violet' },
                    ],
                },
            },
            url: '/portal/requests',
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

const awaiting = {
    id:             'lr-uuid-1',
    request_number: 'LR-0087',
    subject:        'مذكرة رأي في تعديل لائحة الموارد البشرية',
    type:           'legal_opinion',
    status:         'pending_client',
    created_at:     '2026-08-01T09:00:00.000000Z',
    comments_count: 2,
}

const working = {
    ...awaiting,
    id:             'lr-uuid-2',
    request_number: 'LR-0088',
    subject:        'مراجعة عقد توريد',
    type:           'contract_review',
    status:         'under_review',
    comments_count: 0,
}

const defaultProps = {
    requests:  makePaginated([awaiting, working]),
    tab:       null,
    tabCounts: { awaiting: 1, active: 1, closed: 3 },
    canSubmit: true,
}

const tabStrip = () => screen.getByRole('tablist', { name: 'حالة الطلبات' })

// The view preference is remembered in localStorage, so it leaks between tests
// unless it is cleared — exactly the way it would leak between two visits.
beforeEach(() => window.localStorage.clear())

describe('Portal/Requests/Index', () => {
    it('renders the page heading with the true total', () => {
        render(<PortalRequestsIndex {...defaultProps} />)
        expect(screen.getByText('طلباتي القانونية')).toBeInTheDocument()
        expect(screen.getByText(/2 طلب مسجّل باسمكم/)).toBeInTheDocument()
    })

    /** The first question a client opens this page with is "is anything on me". */
    it('renders the four status tabs with their counts', () => {
        render(<PortalRequestsIndex {...defaultProps} />)

        const tabs = screen.getAllByRole('tab')
        expect(tabs).toHaveLength(4)
        // Scoped to the tab strip: «بانتظار اعتمادكم» is legitimately both a tab
        // label and a row badge, so an unscoped query is ambiguous by design.
        expect(within(tabStrip()).getByText('بانتظار اعتمادكم')).toBeInTheDocument()
        expect(tabs[0]).toHaveAttribute('aria-selected', 'true')
    })

    it('marks the active tab from the server, not from local state', () => {
        render(<PortalRequestsIndex {...defaultProps} tab="awaiting" />)

        const awaitingTab = within(tabStrip()).getByText('بانتظار اعتمادكم').closest('[role="tab"]')
        expect(awaitingTab).toHaveAttribute('aria-selected', 'true')
    })

    it('identifies a row by its number and subject', () => {
        render(<PortalRequestsIndex {...defaultProps} />)
        expect(screen.getByText('LR-0087')).toBeInTheDocument()
        expect(screen.getByText('مذكرة رأي في تعديل لائحة الموارد البشرية')).toBeInTheDocument()
    })

    /** The internal review stage is not a thing the company can act on. */
    it('folds the internal statuses into the three the company can read', () => {
        render(<PortalRequestsIndex {...defaultProps} />)

        // On the ROWS, not the tabs: LR-0088 is `under_review` on the server and
        // must still read «جارٍ العمل عليه» here.
        const pending = screen.getByText('LR-0087').closest('button')!
        const review  = screen.getByText('LR-0088').closest('button')!

        expect(within(pending).getByText('بانتظار اعتمادكم')).toBeInTheDocument()
        expect(within(review).getByText('جارٍ العمل عليه')).toBeInTheDocument()
        expect(screen.queryByText('بانتظار الاعتماد الداخلي')).not.toBeInTheDocument()
    })

    it('renders the empty state with a way out of it', () => {
        render(<PortalRequestsIndex {...defaultProps} requests={makePaginated([])} />)
        expect(screen.getByText('لم تُرسلوا أي طلب بعد')).toBeInTheDocument()
    })

    it('renders a distinct empty state when a tab is what emptied the list', () => {
        render(<PortalRequestsIndex {...defaultProps} tab="closed" requests={makePaginated([])} />)
        expect(screen.getByText('لا طلبات في هذا القسم')).toBeInTheDocument()
    })

    it('offers the submit action', () => {
        render(<PortalRequestsIndex {...defaultProps} />)
        expect(screen.getByRole('link', { name: /طلب جديد/ })).toHaveAttribute('href', '/portal/requests/create')
    })

    /** The portal's first paginated list — every other one is an unbounded get(). */
    it('shows the range and total in the pager', () => {
        render(<PortalRequestsIndex {...defaultProps} />)
        expect(screen.getByText('1–2')).toBeInTheDocument()
    })

    /* ── Cards or table ─────────────────────────────────────────────────────── */

    it('opens as cards and offers the table', () => {
        render(<PortalRequestsIndex {...defaultProps} />)

        expect(screen.getByRole('radio', { name: 'بطاقات' })).toHaveAttribute('aria-checked', 'true')
        expect(screen.queryByRole('table')).not.toBeInTheDocument()
    })

    it('switches to a table carrying the same rows', () => {
        render(<PortalRequestsIndex {...defaultProps} />)

        fireEvent.click(screen.getByRole('radio', { name: 'جدول' }))

        const table = screen.getByRole('table')
        expect(within(table).getByText('LR-0087')).toBeInTheDocument()
        expect(within(table).getByText('مذكرة رأي في تعديل لائحة الموارد البشرية')).toBeInTheDocument()
        // Still folded to what a company can act on — the table is a layout,
        // not a second reading of the data.
        expect(within(table).getByText('بانتظار اعتمادكم')).toBeInTheDocument()
        expect(screen.queryByText('بانتظار الاعتماد الداخلي')).not.toBeInTheDocument()
    })

    /** One pager, wherever it lives — the table carries its own inside the card. */
    it('keeps exactly one pager in either layout', () => {
        const { unmount } = render(<PortalRequestsIndex {...defaultProps} />)
        expect(screen.getAllByText('1–2')).toHaveLength(1)
        unmount()

        render(<PortalRequestsIndex {...defaultProps} />)
        fireEvent.click(screen.getByRole('radio', { name: 'جدول' }))
        expect(screen.getAllByText('1–2')).toHaveLength(1)
    })

    /** A preference about the reader's own eyes, remembered by their browser. */
    it('remembers the choice for the next visit', () => {
        const { unmount } = render(<PortalRequestsIndex {...defaultProps} />)
        fireEvent.click(screen.getByRole('radio', { name: 'جدول' }))
        unmount()

        render(<PortalRequestsIndex {...defaultProps} />)
        expect(screen.getByRole('table')).toBeInTheDocument()
        expect(screen.getByRole('radio', { name: 'جدول' })).toHaveAttribute('aria-checked', 'true')
    })

    /** Per screen, not per portal: contracts are few and requests are many. */
    it('does not read the contracts screen preference', () => {
        window.localStorage.setItem('viewMode.portal.contracts', 'table')

        render(<PortalRequestsIndex {...defaultProps} />)

        expect(screen.queryByRole('table')).not.toBeInTheDocument()
    })

    /** A choice between two ways of showing nothing is not a choice. */
    it('withholds the toggle on an empty list', () => {
        render(<PortalRequestsIndex {...defaultProps} requests={makePaginated([])} />)

        expect(screen.queryByRole('radio', { name: 'جدول' })).not.toBeInTheDocument()
    })
})
