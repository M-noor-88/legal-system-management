import { render, screen, within, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import PortalContractsIndex from '@/Pages/Portal/Contracts/Index'
import type { FeeContract, LegalCase } from '@/types/models'
import type { ContractStatus, ContractType } from '@/types/enums'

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
                    contract_type: [
                        { value: 'fixed', label: 'أتعاب مقطوعة', color: 'blue' },
                        { value: 'percentage',  label: 'أتعاب دورية',  color: 'violet' },
                    ],
                },
            },
            url: '/portal/contracts',
        })),
        router: { visit: vi.fn(), get: vi.fn(), post: vi.fn(), reload: vi.fn(), on: vi.fn(() => vi.fn()) },
    }
})

type ContractRow = FeeContract & {
    case?: Pick<LegalCase, 'id' | 'case_number' | 'subject'> | null
    total_billable?: string | null
}

const pending: ContractRow = {
    id:                 'fc-uuid-1',
    contract_number:    'FC-014',
    client_id:          'c-uuid-1',
    case_id:            'lc-uuid-1',
    type:               'fixed' as ContractType,
    amount:             '45000.00',
    total_billable:     '45000.00',
    tax_inclusive:      true,
    installments_count: 1,
    status:             'pending_approval' as ContractStatus,
    terms:              null,
    client_approved_at: null,
    rejection_reason:   null,
    created_at:         '2026-07-01T09:00:00.000000Z',
    case: { id: 'lc-uuid-1', case_number: 'C-0031', subject: 'نزاع مقاولات' },
}

const active: ContractRow = {
    ...pending,
    id:              'fc-uuid-2',
    contract_number: 'FC-015',
    case_id:         null,
    type:            'percentage' as ContractType,
    status:          'active' as ContractStatus,
    case:            null,
}

const defaultProps = { contracts: [pending, active] }

beforeEach(() => window.localStorage.clear())

describe('Portal/Contracts/Index', () => {
    it('renders the contracts with their numbers and type labels', () => {
        render(<PortalContractsIndex {...defaultProps} />)

        expect(screen.getByText('FC-014')).toBeInTheDocument()
        expect(screen.getByText('FC-015')).toBeInTheDocument()
        expect(screen.getByText('أتعاب مقطوعة')).toBeInTheDocument()
    })

    /** The only thing on the company's own plate gets said before anything else. */
    it('leads with the count awaiting the company', () => {
        render(<PortalContractsIndex {...defaultProps} />)

        expect(screen.getByText(/بانتظار مراجعتك وموافقتك/)).toBeInTheDocument()
    })

    it('renders the empty state without a layout choice to make', () => {
        render(<PortalContractsIndex contracts={[]} />)

        expect(screen.getByText('لا توجد عقود')).toBeInTheDocument()
        expect(screen.queryByRole('radio', { name: 'جدول' })).not.toBeInTheDocument()
    })

    /* ── Cards or table ─────────────────────────────────────────────────────── */

    it('opens as cards and offers the table', () => {
        render(<PortalContractsIndex {...defaultProps} />)

        expect(screen.getByRole('radio', { name: 'بطاقات' })).toHaveAttribute('aria-checked', 'true')
        expect(screen.queryByRole('table')).not.toBeInTheDocument()
    })

    it('switches to a table carrying the same rows', () => {
        render(<PortalContractsIndex {...defaultProps} />)

        fireEvent.click(screen.getByRole('radio', { name: 'جدول' }))

        const table = screen.getByRole('table')
        expect(within(table).getByText('FC-014')).toBeInTheDocument()
        expect(within(table).getByText('C-0031')).toBeInTheDocument()
        // The contract with no case says so rather than showing a blank cell.
        expect(within(table).getAllByText('—').length).toBeGreaterThan(0)
    })

    it('remembers the choice for the next visit', () => {
        const { unmount } = render(<PortalContractsIndex {...defaultProps} />)
        fireEvent.click(screen.getByRole('radio', { name: 'جدول' }))
        unmount()

        render(<PortalContractsIndex {...defaultProps} />)
        expect(screen.getByRole('table')).toBeInTheDocument()
    })

    /** Per screen, not per portal — see useViewMode. */
    it('does not read the requests screen preference', () => {
        window.localStorage.setItem('viewMode.portal.requests', 'table')

        render(<PortalContractsIndex {...defaultProps} />)

        expect(screen.queryByRole('table')).not.toBeInTheDocument()
    })
})
