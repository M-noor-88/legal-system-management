import { render, screen } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import PortalCompanyContractsIndex from '@/Pages/Portal/CompanyContracts/Index'
import type { PortalCompanyContract } from '@/types/models'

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
                    advisory_contract_type: [{ value: 'supply', label: 'توريد', color: 'blue' }],
                },
            },
            url: '/portal/company-contracts',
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

const contract: PortalCompanyContract = {
    id:              'ac-uuid-1',
    contract_number: 'AC-014',
    title:           'عقد توريد أجهزة مكتبية',
    type:            'supply',
    counterparty:    'مؤسسة الرياض للتجارة',
    stage:           'signed',
    start_date:      '2025-09-01',
    end_date:        '2027-09-01',
    renewal_date:    '2027-08-01',
    file:            { name: 'العقد الموقّع.pdf', size: 182000, download_url: '/portal/company-contracts/ac-uuid-1/download' },
}

const defaultProps = { contracts: makePaginated([contract]) }

describe('Portal/CompanyContracts/Index', () => {
    it('renders the contract as the company reads it', () => {
        render(<PortalCompanyContractsIndex {...defaultProps} />)

        expect(screen.getByText('AC-014')).toBeInTheDocument()
        expect(screen.getByText('عقد توريد أجهزة مكتبية')).toBeInTheDocument()
        expect(screen.getByText(/مؤسسة الرياض للتجارة/)).toBeInTheDocument()
        expect(screen.getByText('موقّع')).toBeInTheDocument()
    })

    it('offers the copy the office shared', () => {
        render(<PortalCompanyContractsIndex {...defaultProps} />)

        expect(screen.getByRole('link', { name: /تنزيل نسخة العقد/ })).toBeInTheDocument()
    })

    it('says plainly when no copy has been uploaded', () => {
        render(
            <PortalCompanyContractsIndex
                contracts={makePaginated([{ ...contract, file: null }])}
            />,
        )

        expect(screen.getByText('لم تُرفع نسخة بعد.')).toBeInTheDocument()
        expect(screen.queryByRole('link', { name: /تنزيل نسخة العقد/ })).not.toBeInTheDocument()
    })

    /** Read only — the company acts on its contracts by talking to the office. */
    it('offers no action at all beyond downloading', () => {
        render(<PortalCompanyContractsIndex {...defaultProps} />)

        expect(screen.queryByRole('button', { name: /تعديل/ })).not.toBeInTheDocument()
        expect(screen.queryByRole('button', { name: /أرشفة/ })).not.toBeInTheDocument()
        expect(screen.queryByRole('button', { name: /حذف/ })).not.toBeInTheDocument()
    })

    it('warns the company when a contract is running out', () => {
        render(
            <PortalCompanyContractsIndex
                contracts={makePaginated([{ ...contract, end_date: '2020-01-01' }])}
            />,
        )

        expect(screen.getByText(/انتهى منذ/)).toBeInTheDocument()
    })

    it('renders an unclassified contract without inventing a type', () => {
        render(
            <PortalCompanyContractsIndex
                contracts={makePaginated([{ ...contract, type: null }])}
            />,
        )

        expect(screen.getByText('غير مصنّف')).toBeInTheDocument()
    })

    it('addresses the company in the plural when it has nothing yet', () => {
        render(<PortalCompanyContractsIndex contracts={makePaginated([])} />)

        expect(screen.getByText('لا عقود مسجّلة')).toBeInTheDocument()
        expect(screen.getByText(/سيظهر هنا كل عقد يسجّله المكتب لكم/)).toBeInTheDocument()
    })
})
