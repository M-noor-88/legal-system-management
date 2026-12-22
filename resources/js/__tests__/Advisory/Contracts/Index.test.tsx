import { render, screen, within } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import AdvisoryContractsIndex from '@/Pages/Advisory/Contracts/Index'
import type { AdvisoryContract } from '@/types/models'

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
                    advisory_contract_type: [
                        { value: 'supply', label: 'توريد', color: 'blue' },
                        { value: 'lease',  label: 'إيجار', color: 'amber' },
                    ],
                },
            },
            url: '/advisory/contracts',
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

const signed: AdvisoryContract = {
    id:              'ac-uuid-1',
    contract_number: 'AC-014',
    client_id:       'c-uuid-1',
    title:           'عقد توريد أجهزة مكتبية',
    type:            'supply',
    counterparty:    'مؤسسة الرياض للتجارة',
    stage:           'signed',
    start_date:      '2025-09-01',
    end_date:        '2026-09-01',
    renewal_date:    '2026-08-01',
    reminder_days:   30,
    notes:           null,
    created_at:      '2025-09-01T09:00:00.000000Z',
    client:          { id: 'c-uuid-1', name: 'الفيصلية', company_name: 'شركة الفيصلية القابضة', type: 'company' },
    requests_count:  3,
    can:             { update: true, archive: true },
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
    contracts: makePaginated([signed]),
    filters: {
        search: null, stage: null, client_id: null, type: null, window: null,
        sort: 'created_at', dir: 'desc' as const, per_page: 25,
    },
    stages: [
        { value: 'draft',        name: 'مسوّدة' },
        { value: 'under_review', name: 'قيد المراجعة' },
        { value: 'reviewed',     name: 'تمّت مراجعته' },
        { value: 'signed',       name: 'موقّع' },
        { value: 'expired',      name: 'منتهٍ' },
        { value: 'archived',     name: 'مؤرشف' },
    ],
    stageCounts: { all: 1, draft: 0, under_review: 0, reviewed: 0, signed: 1, expired: 0, archived: 0 },
    stats: { total: 1, expiring: 1, renewing: 1, expired: 0 },
    windows: ['30', '60', '90'],
    perPageOptions: [15, 25, 50],
    canCreate: true,
}

describe('Advisory/Contracts/Index', () => {
    it('renders the contract identity and its company', () => {
        render(<AdvisoryContractsIndex {...defaultProps} />)

        expect(screen.getByText('AC-014')).toBeInTheDocument()
        expect(screen.getByText('عقد توريد أجهزة مكتبية')).toBeInTheDocument()
        expect(screen.getByText('شركة الفيصلية القابضة')).toBeInTheDocument()
        expect(screen.getByText('مؤسسة الرياض للتجارة')).toBeInTheDocument()
    })

    /**
     * The two dates prompt different work — negotiate a renewal versus stop a
     * contract lapsing — which is the same reason each carries its own reminder
     * stamp on the server (ق-3). Two figures, not one.
     */
    it('separates the expiry figure from the renewal figure', () => {
        render(<AdvisoryContractsIndex {...defaultProps} />)

        expect(screen.getByText('تنتهي خلال 30 يوماً')).toBeInTheDocument()
        expect(screen.getByText('حان موعد تجديدها')).toBeInTheDocument()
    })

    it('shows the six stages as filter tabs with their counts', () => {
        render(<AdvisoryContractsIndex {...defaultProps} />)

        const tabs = screen.getByRole('tablist', { name: 'تصفية حسب المرحلة' })

        for (const label of ['مسوّدة', 'قيد المراجعة', 'تمّت مراجعته', 'موقّع', 'منتهٍ', 'مؤرشف']) {
            expect(within(tabs).getByRole('tab', { name: new RegExp(label) })).toBeInTheDocument()
        }
    })

    it('renders a contract with no type as unclassified rather than blank', () => {
        render(
            <AdvisoryContractsIndex
                {...defaultProps}
                contracts={makePaginated([{ ...signed, type: null }])}
            />,
        )

        expect(screen.getByText('غير مصنّف')).toBeInTheDocument()
    })

    it('says so plainly when a contract has no end date', () => {
        render(
            <AdvisoryContractsIndex
                {...defaultProps}
                contracts={makePaginated([{ ...signed, end_date: null }])}
            />,
        )

        expect(screen.getByText('بلا تاريخ انتهاء')).toBeInTheDocument()
    })

    it('withholds the edit and archive controls without the abilities', () => {
        render(
            <AdvisoryContractsIndex
                {...defaultProps}
                contracts={makePaginated([{ ...signed, can: { update: false, archive: false } }])}
                canCreate={false}
            />,
        )

        expect(screen.queryByRole('link', { name: /تعديل العقد/ })).not.toBeInTheDocument()
        expect(screen.queryByRole('button', { name: /إجراءات أخرى/ })).not.toBeInTheDocument()
    })

    it('offers the empty state with the create action', () => {
        render(<AdvisoryContractsIndex {...defaultProps} contracts={makePaginated([])} />)

        expect(screen.getByText('لا عقود مسجّلة بعد')).toBeInTheDocument()
        expect(screen.getByRole('link', { name: /تسجيل عقد جديد/ })).toBeInTheDocument()
    })

    /**
     * ⭐ Unsigned ⟶ signed without opening the edit form. The button is rendered
     * from the SERVER's answer — `acceptsSignature()` bounds the ability and the
     * endpoint alike — so a stage that would come back 422 never shows an
     * affordance for it.
     */
    it('offers the one-click signature only where the server granted it', () => {
        render(
            <AdvisoryContractsIndex
                {...defaultProps}
                contracts={makePaginated([
                    { ...signed, id: 'ac-uuid-2', contract_number: 'AC-015', stage: 'draft',
                      can: { update: true, archive: true, sign: true } },
                    { ...signed, id: 'ac-uuid-3', contract_number: 'AC-016', stage: 'reviewed',
                      can: { update: true, archive: true, sign: true } },
                    signed,
                ])}
            />,
        )

        expect(screen.getByRole('button', { name: 'توقيع العقد AC-015' })).toBeInTheDocument()
        // The stage the shortcut exists for: the derivation lands a contract here
        // by itself the moment its review completes.
        expect(screen.getByRole('button', { name: 'توقيع العقد AC-016' })).toBeInTheDocument()
        expect(screen.queryByRole('button', { name: 'توقيع العقد AC-014' })).not.toBeInTheDocument()
    })

    /** A filtered-empty list is a different situation and says so. */
    it('distinguishes filtered-empty from genuinely empty', () => {
        render(
            <AdvisoryContractsIndex
                {...defaultProps}
                contracts={makePaginated([])}
                filters={{ ...defaultProps.filters, search: 'توريد' }}
            />,
        )

        expect(screen.getByText('لا نتائج لـ «توريد»')).toBeInTheDocument()
        expect(screen.getByRole('button', { name: /مسح كل عوامل التصفية/ })).toBeInTheDocument()
    })
})
