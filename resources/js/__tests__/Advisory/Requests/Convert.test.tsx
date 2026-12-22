import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, it, expect, vi } from 'vitest'
import AdvisoryRequestConvert from '@/Pages/Advisory/Requests/Convert'

const post = vi.fn()
const setData = vi.fn()

vi.mock('@inertiajs/react', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@inertiajs/react')>()
    return {
        ...actual,
        Head: () => null,
        useForm: vi.fn((initial: Record<string, string>) => ({
            data: initial,
            setData,
            post,
            processing: false,
            errors: {},
        })),
        usePage: vi.fn(() => ({
            props: {
                auth: { user: { id: 'u-1', name: 'مدير', role: 'office_manager', is_active: true } },
                flash: {},
                lookups: {
                    case_type:   [{ value: 'commercial', label: 'تجارية', color: null }],
                    client_role: [{ value: 'plaintiff', label: 'مدّعي', color: null }],
                },
            },
            url: '/advisory/requests/lr-1/convert',
        })),
        router: { visit: vi.fn(), get: vi.fn(), post: vi.fn(), reload: vi.fn(), on: vi.fn(() => vi.fn()) },
    }
})

const request = {
    id: 'lr-1',
    request_number: 'LR-0042',
    client_id: 'c-1',
    contact_id: null,
    type: 'contract_review',
    priority: 'high',
    status: 'in_progress',
    source: 'staff',
    subject: 'نزاع على تنفيذ عقد التوريد',
    description: 'الطرف الآخر تأخر في التسليم ثلاثة أشهر',
    requesting_department: null,
    assigned_to: 'u-9',
    requested_by: 'u-1',
    due_date: null,
    expected_days: null,
    requires_client_approval: false,
    approved_by: null,
    approved_at: null,
    rejection_reason: null,
    case_id: null,
    created_at: '2026-08-01T09:00:00.000000Z',
    client: { id: 'c-1', name: 'مؤسسة الفيصلية', company_name: 'شركة الفيصلية للتجارة', type: 'company' },
    assignee: { id: 'u-9', name: 'المستشار فيصل' },
}

const defaultProps = {
    auth: { user: { id: 'u-1', name: 'مدير', role: 'office_manager', is_active: true } },
    flash: {},
    request,
    moving: { attachments: 3, shared: 1, tasks: 2 },
    lawyers: [
        { id: 'u-9', name: 'المستشار فيصل' },
        { id: 'u-7', name: 'المحامي سعد' },
    ],
    // The option label is «{name} ({city})» — two courts can share a name across
    // cities, so the city is what makes the choice unambiguous.
    courts: [
        { id: 1, name: 'المحكمة التجارية', city: 'الرياض' },
        { id: 2, name: 'محكمة الاستئناف', city: 'جدة' },
    ],
} as unknown as React.ComponentProps<typeof AdvisoryRequestConvert>

describe('Advisory/Requests/Convert', () => {
    /**
     * The whole reason this is a page: a case needs four facts the request does
     * not carry, all NOT NULL on `legal_cases`.
     */
    it('asks for the four facts the request cannot supply', () => {
        render(<AdvisoryRequestConvert {...defaultProps} />)

        expect(screen.getByLabelText(/المحامي المسؤول/)).toBeInTheDocument()
        expect(screen.getByLabelText(/المحكمة/)).toBeInTheDocument()
        expect(screen.getByLabelText(/نوع القضية/)).toBeInTheDocument()
        expect(screen.getByLabelText(/صفة الموكّل/)).toBeInTheDocument()
    })

    it('pre-fills what the request does know', () => {
        render(<AdvisoryRequestConvert {...defaultProps} />)

        expect(screen.getByLabelText(/الموضوع/)).toHaveValue('نزاع على تنفيذ عقد التوريد')
        expect(screen.getByLabelText(/وصف القضية/)).toHaveValue('الطرف الآخر تأخر في التسليم ثلاثة أشهر')
        // The adviser who did the advisory work is the obvious first candidate.
        expect(screen.getByLabelText(/المحامي المسؤول/)).toHaveValue('u-9')
    })

    it('offers the lookup-backed classifications rather than free text', () => {
        render(<AdvisoryRequestConvert {...defaultProps} />)

        expect(screen.getByRole('option', { name: 'تجارية' })).toBeInTheDocument()
        expect(screen.getByRole('option', { name: 'مدّعي' })).toBeInTheDocument()
        expect(screen.getByRole('option', { name: 'المحكمة التجارية (الرياض)' })).toBeInTheDocument()
    })

    /* ── The "what moves" panel ────────────────────────────────────────── */

    it('states exactly what will be carried across', () => {
        render(<AdvisoryRequestConvert {...defaultProps} />)

        expect(screen.getByText(/3 مرفق يُنسَخ إلى مستندات القضية/)).toBeInTheDocument()
        // 3 total − 1 shared = 2 internal, and they stay internal.
        expect(screen.getByText(/2 منها داخلي ويبقى غير مشترك مع العميل/)).toBeInTheDocument()
        expect(screen.getByText(/2 مهمة تُربط بالقضية/)).toBeInTheDocument()
        expect(screen.getByText(/شركة الفيصلية للتجارة/)).toBeInTheDocument()
    })

    it('says plainly when there is nothing to carry', () => {
        render(
            <AdvisoryRequestConvert {...defaultProps} moving={{ attachments: 0, shared: 0, tasks: 0 }} />,
        )

        expect(screen.getByText('لا مرفقات على هذا الطلب')).toBeInTheDocument()
        expect(screen.getByText('لا مهام مفتوحة على هذا الطلب')).toBeInTheDocument()
        expect(screen.queryByText(/منها داخلي/)).not.toBeInTheDocument()
    })

    /** Irreversible, and the reader is told so before they fill anything in. */
    it('warns that the step is final and that the request survives it', () => {
        render(<AdvisoryRequestConvert {...defaultProps} />)

        expect(screen.getByText(/إجراء نهائي/)).toBeInTheDocument()
        expect(screen.getByText(/يبقى في سجل الاستشارات بحالة «محوّل إلى قضية»/)).toBeInTheDocument()
    })

    it('posts to the request-scoped convert endpoint', async () => {
        post.mockClear()
        render(<AdvisoryRequestConvert {...defaultProps} />)

        await userEvent.click(screen.getByRole('button', { name: /تحويل إلى قضية/ }))

        expect(post).toHaveBeenCalledWith('/advisory/requests/lr-1/convert')
    })

    it('keeps the request number visible in the breadcrumb and the header', () => {
        render(<AdvisoryRequestConvert {...defaultProps} />)

        expect(screen.getByRole('link', { name: 'LR-0042' }))
            .toHaveAttribute('href', '/advisory/requests/lr-1')
        expect(screen.getByText(/LR-0042 — نزاع على تنفيذ عقد التوريد/)).toBeInTheDocument()
    })
})
