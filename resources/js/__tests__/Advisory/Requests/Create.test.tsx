import { render, screen } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import AdvisoryRequestCreate from '@/Pages/Advisory/Requests/Create'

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
                    task_priority: [
                        { value: 'high', label: 'عالية', color: 'rose' },
                        { value: 'medium', label: 'متوسطة', color: 'amber' },
                    ],
                    legal_request_type: [
                        { value: 'consultation', label: 'استشارة', color: 'blue' },
                        { value: 'contract_review', label: 'مراجعة عقد', color: 'violet' },
                    ],
                },
            },
            url: '/advisory/requests/create',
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
        { id: 'c-uuid-1', name: 'شركة الفهد', company_name: 'شركة الفهد للمقاولات', type: 'company' },
        { id: 'c-uuid-2', name: 'مؤسسة النخبة', company_name: null, type: 'individual' },
    ],
    contacts: [],
    // S6 — controller-supplied, per company. Empty by default: most request
    // types never look at it, and «مراجعة عقد» works with an empty list too
    // (the service registers a new contract).
    contracts: [],
    users: [{ id: 'u-uuid-2', name: 'المستشار سعد' }],
    canAssign: true,
}

describe('Advisory/Requests/Create', () => {
    it('renders the page heading', () => {
        render(<AdvisoryRequestCreate {...defaultProps} />)
        expect(screen.getByText('تسجيل طلب قانوني')).toBeInTheDocument()
    })

    it('renders the three form sections', () => {
        render(<AdvisoryRequestCreate {...defaultProps} />)
        expect(screen.getByText('العميل والجهة الطالبة')).toBeInTheDocument()
        expect(screen.getByText('تصنيف الطلب')).toBeInTheDocument()
        expect(screen.getByText('التنفيذ والاستحقاق')).toBeInTheDocument()
    })

    it('lists every client, company or not', () => {
        render(<AdvisoryRequestCreate {...defaultProps} />)
        expect(screen.getByText('شركة الفهد للمقاولات')).toBeInTheDocument()
        expect(screen.getByText('مؤسسة النخبة')).toBeInTheDocument()
    })

    it('offers the admin-managed request types and priorities from the lookups', () => {
        render(<AdvisoryRequestCreate {...defaultProps} />)
        expect(screen.getByText('استشارة')).toBeInTheDocument()
        expect(screen.getByText('مراجعة عقد')).toBeInTheDocument()
        expect(screen.getByText('عالية')).toBeInTheDocument()
    })

    // The company-only fields do not exist until a company is chosen — showing
    // a permanently disabled control is a question the operator must answer
    // with "ignore me".
    it('shows no company-only fields before a client is chosen', () => {
        render(<AdvisoryRequestCreate {...defaultProps} />)
        expect(screen.queryByLabelText(/الممثل الطالب/)).not.toBeInTheDocument()
        expect(screen.queryByLabelText(/الإدارة الطالبة/)).not.toBeInTheDocument()
        expect(screen.getByText(/اختر العميل أولاً/)).toBeInTheDocument()
    })

    /**
     * ⭐ An individual client IS the requester — there is nobody standing
     * between them and the firm, so neither a representative nor a requesting
     * department has any meaning.
     */
    it('hides the representative and department fields for an individual client', () => {
        render(<AdvisoryRequestCreate {...defaultProps} prefill={{ client_id: 'c-uuid-2', type: '', advisory_contract_id: '' }} />)
        expect(screen.queryByLabelText(/الممثل الطالب/)).not.toBeInTheDocument()
        expect(screen.queryByLabelText(/الإدارة الطالبة/)).not.toBeInTheDocument()
    })

    it('shows them for a company', () => {
        render(<AdvisoryRequestCreate {...defaultProps} prefill={{ client_id: 'c-uuid-1', type: '', advisory_contract_id: '' }} />)
        expect(screen.getByLabelText(/الممثل الطالب/)).toBeInTheDocument()
        expect(screen.getByLabelText(/الإدارة الطالبة/)).toBeInTheDocument()
    })

    // A dead end is worse than an empty list: the empty state must lead
    // somewhere, and the company file is where representatives are added.
    it('links to the company file when a company has no representatives yet', () => {
        render(<AdvisoryRequestCreate {...defaultProps} prefill={{ client_id: 'c-uuid-1', type: '', advisory_contract_id: '' }} />)
        expect(screen.getByText(/لا ممثلون مسجّلون بعد/)).toBeInTheDocument()
        expect(screen.getByRole('link', { name: /أضف ممثلاً/ }))
            .toHaveAttribute('href', '/advisory/companies/c-uuid-1?tab=contacts')
    })

    it('enables the representative select once its company has contacts', () => {
        render(
            <AdvisoryRequestCreate
                {...defaultProps}
                prefill={{ client_id: 'c-uuid-1', type: '', advisory_contract_id: '' }}
                contacts={[{ id: 'ct-1', name: 'أحمد العتيبي', position: 'مدير الشؤون القانونية', is_primary: true }]}
            />,
        )
        expect(screen.getByText('أحمد العتيبي — مدير الشؤون القانونية')).toBeInTheDocument()
        expect((screen.getByLabelText(/الممثل الطالب/) as HTMLSelectElement).disabled).toBe(false)
    })

    it('offers the assignee field to a viewer who may assign', () => {
        render(<AdvisoryRequestCreate {...defaultProps} />)
        expect(screen.getByText('— بلا إسناد الآن —')).toBeInTheDocument()
    })

    // Permission-shaped: someone who cannot assign never sees the field, and the
    // server refuses the value anyway.
    it('withholds the assignee field from a viewer who may not assign', () => {
        render(<AdvisoryRequestCreate {...defaultProps} canAssign={false} />)
        expect(screen.queryByText('— بلا إسناد الآن —')).not.toBeInTheDocument()
    })

    it('renders the client-approval toggle as a switch, LTR-safe', () => {
        render(<AdvisoryRequestCreate {...defaultProps} />)
        const toggle = screen.getByRole('switch', { name: 'يتطلب اعتماد الشركة' })
        expect(toggle).toHaveAttribute('aria-checked', 'false')
        expect(toggle).toHaveAttribute('dir', 'ltr')
    })

    it('nudges towards setting a deadline while none is chosen', () => {
        render(<AdvisoryRequestCreate {...defaultProps} />)
        expect(screen.getByText(/بلا تاريخ استحقاق لن يظهر الطلب في قوائم المتأخرات/)).toBeInTheDocument()
    })
})
