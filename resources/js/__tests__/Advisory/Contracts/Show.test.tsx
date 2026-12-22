import { render, screen } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import AdvisoryContractShow from '@/Pages/Advisory/Contracts/Show'
import type { AdvisoryContract, ContractReview, Obligation } from '@/types/models'

vi.mock('@inertiajs/react', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@inertiajs/react')>()
    return {
        ...actual,
        Head: () => null,
        // The real Deferred resolves usePage from inside the package, so the
        // mock above never reaches it. Stubbed to mirror what it actually does:
        // children once the prop has arrived, fallback while it has not.
        Deferred: ({ children, fallback, data }: {
            children: React.ReactNode
            fallback: React.ReactNode
            data: string | string[]
        }) => {
            const keys = Array.isArray(data) ? data : [data]
            return keys.every((k) => loadedProps.has(k)) ? <>{children}</> : <>{fallback}</>
        },
        useForm: vi.fn(() => ({
            data: { file: null },
            setData: vi.fn(),
            post: vi.fn(),
            reset: vi.fn(),
            processing: false,
            progress: null,
            errors: {},
        })),
        usePage: vi.fn(() => ({
            props: {
                auth: { user: { id: 'u-uuid-1', name: 'مدير', role: 'office_manager', is_active: true } },
                flash: {},
                lookups: {
                    advisory_contract_type: [{ value: 'supply', label: 'توريد', color: 'blue' }],
                },
            },
            url: '/advisory/contracts/ac-uuid-1',
        })),
        router: { visit: vi.fn(), get: vi.fn(), post: vi.fn(), delete: vi.fn(), reload: vi.fn(), on: vi.fn(() => vi.fn()) },
    }
})

/** Which deferred props the current render is pretending have landed. */
const loadedProps = new Set<string>(['obligations'])

const contract: AdvisoryContract = {
    id:              'ac-uuid-1',
    contract_number: 'AC-014',
    client_id:       'c-uuid-1',
    title:           'عقد توريد أجهزة مكتبية',
    type:            'supply',
    counterparty:    'مؤسسة الرياض للتجارة',
    stage:           'signed',
    start_date:      '2025-09-01',
    end_date:        '2027-09-01',
    renewal_date:    null,
    reminder_days:   30,
    notes:           null,
    created_at:      '2025-09-01T09:00:00.000000Z',
    client:          { id: 'c-uuid-1', name: 'الفيصلية', company_name: 'شركة الفيصلية القابضة', type: 'company' },
}

const reviews: ContractReview[] = [
    {
        id: 'lr-1', request_number: 'LR-0087', subject: 'مراجعة أولية',
        status: 'completed', assigned_to: 'u-uuid-2', due_date: null,
        created_at: '2026-03-14T09:00:00.000000Z',
    },
    {
        id: 'lr-2', request_number: 'LR-0142', subject: 'مراجعة ملحق العقد',
        status: 'in_progress', assigned_to: 'u-uuid-2', due_date: null,
        created_at: '2026-06-02T09:00:00.000000Z',
    },
]

const obligations: Obligation[] = [
    {
        id: 'ob-1', client_id: 'c-uuid-1', advisory_contract_id: 'ac-uuid-1',
        responsible_user_id: 'u-uuid-2', title: 'تجديد العقد AC-014',
        type: 'contract_renewal', due_date: '2027-08-01', status: 'open',
        reminder_days: 30, recurrence: 'annual', recurrence_until: null,
        completed_at: null, notes: null, created_at: '2026-01-01T09:00:00.000000Z',
    },
]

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
    contract,
    file: null,
    reviews,
    obligations,
    can: { update: true, archive: true, manageFile: true, createRequest: true, viewCompany: true },
}

describe('Advisory/Contracts/Show', () => {
    it('renders the contract identity and its dates', () => {
        render(<AdvisoryContractShow {...defaultProps} />)

        expect(screen.getByText('عقد توريد أجهزة مكتبية')).toBeInTheDocument()
        // Legitimately twice: the breadcrumb and the registry strip both name it.
        expect(screen.getAllByText('AC-014').length).toBeGreaterThanOrEqual(1)
        expect(screen.getByText(/مؤسسة الرياض للتجارة/)).toBeInTheDocument()
    })

    /**
     * ⭐ The review history is the hero of this page (D-08), which is why the
     * page has no tab strip at all: a contract collects an initial review, an
     * addendum and a renewal over its life, and hiding that behind a click would
     * hide the answer to the question that brought the reader here.
     */
    it('shows every review of this contract without a click', () => {
        render(<AdvisoryContractShow {...defaultProps} />)

        expect(screen.getByText('مراجعات هذا العقد')).toBeInTheDocument()
        expect(screen.getByText('LR-0087')).toBeInTheDocument()
        expect(screen.getByText('مراجعة أولية')).toBeInTheDocument()
        expect(screen.getByText('LR-0142')).toBeInTheDocument()
        expect(screen.getByText('مراجعة ملحق العقد')).toBeInTheDocument()

        // No tab strip on this page — deliberately.
        expect(screen.queryByRole('tablist')).not.toBeInTheDocument()
    })

    it('invites the first review when there is no history yet', () => {
        render(<AdvisoryContractShow {...defaultProps} reviews={[]} />)

        expect(screen.getByText('لم يُراجَع هذا العقد بعد')).toBeInTheDocument()
    })

    /**
     * The label is the guard: it states who sees the file, so the office's
     * marked-up draft does not land in the slot the company downloads from.
     */
    it('states that the stored copy is the one the company sees', () => {
        render(<AdvisoryContractShow {...defaultProps} />)

        expect(screen.getByText(/تراها الشركة في بوابتها/)).toBeInTheDocument()
        expect(screen.getByRole('button', { name: /رفع نسخة العقد/ })).toBeInTheDocument()
    })

    it('offers a download once a copy exists', () => {
        render(
            <AdvisoryContractShow
                {...defaultProps}
                file={{ name: 'العقد الموقّع.pdf', size: 182000, download_url: '/advisory/contracts/ac-uuid-1/file/download' }}
            />,
        )

        expect(screen.getByText('العقد الموقّع.pdf')).toBeInTheDocument()
        expect(screen.getByRole('button', { name: /استبدال النسخة/ })).toBeInTheDocument()
    })

    it('withholds every file control without the ability', () => {
        render(
            <AdvisoryContractShow
                {...defaultProps}
                can={{ update: false, archive: false, manageFile: false, createRequest: false, viewCompany: false }}
            />,
        )

        expect(screen.queryByRole('button', { name: /رفع نسخة العقد/ })).not.toBeInTheDocument()
        expect(screen.queryByRole('link', { name: /^تعديل/ })).not.toBeInTheDocument()
        expect(screen.getByText('لم تُرفع نسخة بعد.')).toBeInTheDocument()
    })

    /**
     * ⭐ A computed stage is explained rather than silently missing from the
     * form: the badge above says «قيد المراجعة» while the select cannot offer
     * it, and an unexplained gap between the two reads as a bug.
     */
    it('explains a stage the office did not choose', () => {
        render(
            <AdvisoryContractShow
                {...defaultProps}
                contract={{ ...contract, stage: 'under_review' }}
            />,
        )

        expect(screen.getByText(/يحسبها النظام/)).toBeInTheDocument()
    })

    it('warns when the contract has already lapsed', () => {
        render(
            <AdvisoryContractShow
                {...defaultProps}
                contract={{ ...contract, end_date: '2020-01-01' }}
            />,
        )

        expect(screen.getByText(/ولم يُؤرشف بعد/)).toBeInTheDocument()
    })

    it('lists the deadlines this contract generated', () => {
        render(<AdvisoryContractShow {...defaultProps} />)

        expect(screen.getByText('الالتزامات المرتبطة')).toBeInTheDocument()
        expect(screen.getByText('تجديد العقد AC-014')).toBeInTheDocument()
    })

    /** Deferred props arrive `undefined`; the panel must survive that. */
    it('survives the deferred obligations panel not having arrived', () => {
        render(<AdvisoryContractShow {...defaultProps} obligations={undefined} />)

        expect(screen.getByText('الالتزامات المرتبطة')).toBeInTheDocument()
    })
})
