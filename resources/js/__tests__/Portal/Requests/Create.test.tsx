import { render, screen } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import PortalRequestCreate from '@/Pages/Portal/Requests/Create'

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
                        { value: 'consultation',    label: 'استشارة',     color: 'blue' },
                        { value: 'contract_review', label: 'مراجعة عقد',  color: 'violet' },
                    ],
                },
            },
            url: '/portal/requests/create',
        })),
        router: { visit: vi.fn(), get: vi.fn(), post: vi.fn(), reload: vi.fn(), on: vi.fn(() => vi.fn()) },
    }
})

const contacts = [
    { id: 'ct-1', name: 'أحمد العتيبي', position: 'مدير الشؤون القانونية', is_primary: true },
    { id: 'ct-2', name: 'ريم الدوسري',  position: 'مديرة المشتريات',       is_primary: false },
]

const defaultProps = {
    contacts,
    isCompany: true,
    maxKb:     20480,
}

describe('Portal/Requests/Create', () => {
    it('renders the heading and the admin-managed request types', () => {
        render(<PortalRequestCreate {...defaultProps} />)
        expect(screen.getAllByText('طلب قانوني جديد').length).toBeGreaterThanOrEqual(1)
        expect(screen.getByText('استشارة')).toBeInTheDocument()
        expect(screen.getByText('مراجعة عقد')).toBeInTheDocument()
    })

    /**
     * ⭐ The two company-only fields. Both describe facts only the COMPANY holds
     * — which department is asking, and who is asking — so not offering them
     * here would just move the question to a phone call.
     */
    it('asks a company for its department and its representative', () => {
        render(<PortalRequestCreate {...defaultProps} />)

        expect(screen.getByLabelText(/الإدارة الطالبة/)).toBeInTheDocument()
        expect(screen.getByLabelText(/مقدّم الطلب/)).toBeInTheDocument()
        expect(screen.getByText('أحمد العتيبي — مدير الشؤون القانونية')).toBeInTheDocument()
    })

    /** An individual IS the requester: no department, nobody to name (S4). */
    it('hides both company-only fields from an individual client', () => {
        render(<PortalRequestCreate {...defaultProps} isCompany={false} contacts={[]} />)

        expect(screen.queryByLabelText(/الإدارة الطالبة/)).not.toBeInTheDocument()
        expect(screen.queryByLabelText(/مقدّم الطلب/)).not.toBeInTheDocument()
    })

    /**
     * `isCompany` is server-sent rather than inferred from the contact list — a
     * company that has not registered anybody yet still has departments.
     */
    it('keeps the department field for a company with no representatives yet', () => {
        render(<PortalRequestCreate {...defaultProps} contacts={[]} />)

        expect(screen.getByLabelText(/الإدارة الطالبة/)).toBeInTheDocument()
        // …while the representative select has nothing to offer, so it is absent.
        expect(screen.queryByLabelText(/مقدّم الطلب/)).not.toBeInTheDocument()
    })

    /** Everything the office decides while reading the request is absent. */
    it('never asks the company for the office-side judgements', () => {
        render(<PortalRequestCreate {...defaultProps} />)

        expect(screen.queryByLabelText(/الأولوية/)).not.toBeInTheDocument()
        expect(screen.queryByLabelText(/تاريخ الاستحقاق/)).not.toBeInTheDocument()
        expect(screen.queryByRole('switch')).not.toBeInTheDocument()
    })

    it('offers an optional attachment with the size limit stated', () => {
        render(<PortalRequestCreate {...defaultProps} />)
        expect(screen.getByText(/حتى 20MB/)).toBeInTheDocument()
    })

    it('keeps submit disabled until the two required fields are filled', () => {
        render(<PortalRequestCreate {...defaultProps} />)
        const submit = screen.getByRole('button', { name: (n) => n.includes('إرسال الطلب') })
        expect(submit).toBeDisabled()
    })
})
