import { render, screen } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import ObligationShow from '@/Pages/Advisory/Obligations/Show'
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
                    obligation_type: [{ value: 'license_renewal', label: 'تجديد رخصة', color: 'amber' }],
                },
            },
            url: '/advisory/obligations/ob-uuid-1',
        })),
        router: { visit: vi.fn(), get: vi.fn(), post: vi.fn(), reload: vi.fn(), on: vi.fn(() => vi.fn()) },
    }
})

const obligation: Obligation = {
    id:                   'ob-uuid-1',
    client_id:            'c-uuid-1',
    advisory_contract_id: 'ac-uuid-1',
    responsible_user_id:  'u-uuid-2',
    title:                'تجديد رخصة البلدية',
    type:                 'license_renewal',
    due_date:             '2027-03-01',
    status:               'open',
    reminder_days:        7,
    recurrence:           'annual',
    recurrence_until:     '2032-03-01',
    completed_at:         null,
    reminder_sent_at:     null,
    notes:                'يُرفع الطلب عبر بوابة البلدية قبل الموعد بأسبوعين.',
    created_at:           '2026-01-05T09:00:00.000000Z',
    client:               { id: 'c-uuid-1', name: 'الفيصلية', company_name: 'شركة الفيصلية القابضة', type: 'company' },
    responsible:          { id: 'u-uuid-2', name: 'فيصل المحامي' },
    contract:             { id: 'ac-uuid-1', contract_number: 'AC-014', title: 'عقد توريد', stage: 'signed' },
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
    obligation,
    activities: [
        {
            id: '1',
            description: 'تم تحديث الالتزام',
            causer_name: 'سارة الكاتبة',
            created_at: '2026-02-01T09:00:00.000000Z',
        },
    ],
    can: { view: true, update: true, complete: true, cancel: true, viewCompany: true, viewContract: true },
}

describe('Advisory/Obligations/Show', () => {
    it('renders the record with its company, owner and contract', () => {
        render(<ObligationShow {...defaultProps} />)

        expect(screen.getByRole('heading', { name: 'تجديد رخصة البلدية' })).toBeInTheDocument()
        expect(screen.getAllByText('شركة الفيصلية القابضة').length).toBeGreaterThan(0)
        expect(screen.getByText('فيصل المحامي')).toBeInTheDocument()
        expect(screen.getAllByText('AC-014').length).toBeGreaterThan(0)
    })

    /** 🔴 Office-internal — the portal never selects this column at all (ق-6). */
    it('shows the office notes a list row has no room for', () => {
        render(<ObligationShow {...defaultProps} />)

        expect(screen.getByText('يُرفع الطلب عبر بوابة البلدية قبل الموعد بأسبوعين.')).toBeInTheDocument()
    })

    /**
     * ⭐ Closing a repeating obligation writes a row into next year, measured
     * from the CURRENT due date. That is the surprising half of the primary
     * button, so the page says it while there is still time to read.
     */
    it('explains the recurrence rather than only labelling it', () => {
        render(<ObligationShow {...defaultProps} />)

        expect(screen.getByText(/تاريخ الاستحقاق الحالي/)).toBeInTheDocument()
        expect(screen.getAllByText('سنوي').length).toBeGreaterThan(0)
    })

    it('states plainly when a deadline does not repeat', () => {
        render(<ObligationShow {...defaultProps} obligation={{ ...obligation, recurrence: 'none' }} />)

        expect(screen.getByText(/موعد لمرة واحدة/)).toBeInTheDocument()
    })

    it('warns when the deadline has passed', () => {
        render(
            <ObligationShow
                {...defaultProps}
                obligation={{ ...obligation, due_date: '2020-01-01', status: 'overdue' }}
            />,
        )

        expect(screen.getByText(/لم يُغلَق الالتزام بعد/)).toBeInTheDocument()
    })

    /** The same silent gap D-04 built three layers around, in a smaller form. */
    it('warns when nobody owns the obligation', () => {
        render(
            <ObligationShow
                {...defaultProps}
                obligation={{ ...obligation, responsible_user_id: null, responsible: null }}
            />,
        )

        expect(screen.getByText(/لا مسؤول على هذا الالتزام/)).toBeInTheDocument()
    })

    it('offers close and edit only with the abilities', () => {
        render(<ObligationShow {...defaultProps} />)

        expect(screen.getByRole('button', { name: /إغلاق الالتزام/ })).toBeInTheDocument()
        expect(screen.getByRole('link', { name: /تعديل/ })).toBeInTheDocument()
    })

    it('withholds every action from a viewer who may only read', () => {
        render(
            <ObligationShow
                {...defaultProps}
                can={{ view: true, update: false, complete: false, cancel: false }}
            />,
        )

        expect(screen.queryByRole('button', { name: /إغلاق الالتزام/ })).not.toBeInTheDocument()
        expect(screen.queryByRole('link', { name: /تعديل/ })).not.toBeInTheDocument()
    })

    /**
     * An obligation and its contract carry different definitions of «own»
     * (D-08), so a reader can legitimately hold one and not the other. Show the
     * reference either way; link only where the server said yes.
     */
    it('names the contract without linking it when the viewer may not open it', () => {
        render(<ObligationShow {...defaultProps} can={{ ...defaultProps.can, viewContract: false }} />)

        expect(screen.queryByRole('link', { name: /AC-014/ })).not.toBeInTheDocument()
        expect(screen.getByText(/لا تملك صلاحية فتح هذا العقد/)).toBeInTheDocument()
    })

    it('says so when the deadline hangs off no contract', () => {
        render(
            <ObligationShow
                {...defaultProps}
                obligation={{ ...obligation, advisory_contract_id: null, contract: null }}
            />,
        )

        expect(screen.getByText(/غير مرتبط بعقد/)).toBeInTheDocument()
    })

    it('renders the audit trail', () => {
        render(<ObligationShow {...defaultProps} />)

        expect(screen.getByText('تم تحديث الالتزام')).toBeInTheDocument()
        expect(screen.getByText(/سارة الكاتبة/)).toBeInTheDocument()
    })

    it('offers an empty audit trail rather than a blank panel', () => {
        render(<ObligationShow {...defaultProps} activities={[]} />)

        expect(screen.getByText('لا سجل نشاط بعد')).toBeInTheDocument()
    })
})
