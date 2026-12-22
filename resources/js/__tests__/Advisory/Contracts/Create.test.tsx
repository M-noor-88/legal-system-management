import { render, screen } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import AdvisoryContractCreate from '@/Pages/Advisory/Contracts/Create'

const formData: Record<string, unknown> = {
    client_id: '', title: '', type: '', counterparty: '', stage: 'draft',
    start_date: '', end_date: '', renewal_date: '', reminder_days: '30',
    notes: '', file: null,
    create_renewal_obligation: true, renewal_responsible_id: '',
}

vi.mock('@inertiajs/react', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@inertiajs/react')>()
    return {
        ...actual,
        Head: () => null,
        useForm: vi.fn(() => ({
            data: formData,
            setData: vi.fn(),
            post: vi.fn(),
            processing: false,
            errors: {},
            isDirty: false,
        })),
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
            url: '/advisory/contracts/create',
        })),
        router: { visit: vi.fn(), get: vi.fn(), post: vi.fn(), reload: vi.fn(), on: vi.fn(() => vi.fn()) },
    }
})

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
    clients: [
        { id: 'c-uuid-1', name: 'الفيصلية', company_name: 'شركة الفيصلية القابضة', type: 'company' },
    ],
    // ⭐ What the server actually sends: AdvisoryContractStage::manualOptions().
    stageOptions: [
        { value: 'draft',    name: 'مسوّدة' },
        { value: 'signed',   name: 'موقّع' },
        { value: 'archived', name: 'مؤرشف' },
    ],
    users: [{ id: 'u-uuid-2', name: 'فيصل المحامي' }],
    maxKb: 20480,
}

describe('Advisory/Contracts/Create', () => {
    it('renders the heading and the admin-managed contract types', () => {
        render(<AdvisoryContractCreate {...defaultProps} />)

        expect(screen.getAllByText('تسجيل عقد شركة').length).toBeGreaterThanOrEqual(1)
        expect(screen.getByText('توريد')).toBeInTheDocument()
        expect(screen.getByText('إيجار')).toBeInTheDocument()
    })

    /**
     * ⭐ Three of the six stages exist and the form must not offer them:
     * `under_review` and `reviewed` are computed from the linked review
     * requests, `expired` by the nightly sweep. A select showing a value the
     * user cannot really choose is a small lie repeated every day.
     */
    it('offers only the three stages a human may assert', () => {
        render(<AdvisoryContractCreate {...defaultProps} />)

        const stage = screen.getByLabelText(/المرحلة/) as HTMLSelectElement
        const offered = Array.from(stage.options).map((o) => o.value)

        expect(offered).toEqual(['draft', 'signed', 'archived'])
        expect(offered).not.toContain('under_review')
        expect(offered).not.toContain('reviewed')
        expect(offered).not.toContain('expired')
    })

    it('states who will see the copy that gets uploaded', () => {
        render(<AdvisoryContractCreate {...defaultProps} />)

        expect(screen.getByText('نسخة العقد — تراها الشركة')).toBeInTheDocument()
        expect(screen.getByText(/حتى 20MB/)).toBeInTheDocument()
    })

    /**
     * A contract needs a month's notice, not a day's — the ceiling here is 180
     * where hearings and tasks cap at 30, because renewing takes negotiation.
     */
    it('allows a reminder window far longer than a hearing would need', () => {
        render(<AdvisoryContractCreate {...defaultProps} />)

        const reminder = screen.getByLabelText(/مهلة التنبيه/) as HTMLInputElement
        expect(reminder.max).toBe('180')
    })

    /** The suggestion appears only once there is a date to hang it on. */
    it('hides the renewal suggestion until a renewal date is entered', () => {
        render(<AdvisoryContractCreate {...defaultProps} />)

        expect(screen.queryByText(/أنشئ التزام تجديد لهذا العقد/)).not.toBeInTheDocument()
    })

    it('shows the renewal suggestion, pre-ticked and describing what it will create', () => {
        formData.renewal_date = '2027-08-01'

        render(<AdvisoryContractCreate {...defaultProps} />)

        expect(screen.getByText('أنشئ التزام تجديد لهذا العقد')).toBeInTheDocument()
        // It states the consequence rather than assuming it is understood.
        expect(screen.getByText(/سيُسجَّل التزام «تجديد عقد» يستحق في/)).toBeInTheDocument()
        expect(screen.getByLabelText(/المسؤول عن التجديد/)).toBeInTheDocument()

        formData.renewal_date = ''
    })

    it('wires every label to its control', () => {
        render(<AdvisoryContractCreate {...defaultProps} />)

        for (const label of [/الشركة/, /عنوان العقد/, /نوع العقد/, /الطرف الآخر/, /المرحلة/, /تاريخ الانتهاء/]) {
            expect(screen.getByLabelText(label)).toBeInTheDocument()
        }
    })
})
