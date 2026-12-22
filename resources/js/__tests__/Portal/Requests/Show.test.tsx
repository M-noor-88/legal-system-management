import { render, screen } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import PortalRequestShow from '@/Pages/Portal/Requests/Show'
import type { RequestAttachment, RequestComment } from '@/types/models'

vi.mock('@inertiajs/react', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@inertiajs/react')>()
    return {
        ...actual,
        Head: () => null,
        useForm: vi.fn(() => ({
            data: { reason: '', contact_id: '', body: '', is_internal: false, file: null, is_shared: false },
            setData: vi.fn(),
            post: vi.fn(),
            reset: vi.fn(),
            processing: false,
            progress: null,
            errors: {},
        })),
        usePage: vi.fn(() => ({
            props: {
                auth: { user: null, client: { id: 'c-uuid-1', name: 'شركة الفيصلية', email: 'a@f.sa' } },
                flash: {},
                lookups: {
                    legal_request_type: [
                        { value: 'legal_opinion', label: 'رأي قانوني', color: 'emerald' },
                    ],
                },
            },
            url: '/portal/requests/lr-uuid-1',
        })),
        router: { visit: vi.fn(), get: vi.fn(), post: vi.fn(), delete: vi.fn(), patch: vi.fn(), reload: vi.fn(), on: vi.fn(() => vi.fn()) },
    }
})

const request = {
    id:             'lr-uuid-1',
    request_number: 'LR-0087',
    subject:        'مذكرة رأي في تعديل لائحة الموارد البشرية',
    description:    'نرجو بيان الأثر النظامي للتعديل.',
    type:           'legal_opinion',
    status:         'pending_client',
    created_at:     '2026-08-01T09:00:00.000000Z',
    due_date:       '2026-08-20',
    contact:        { name: 'أحمد العتيبي', position: 'مدير الشؤون القانونية' },
    requesting_department: 'الموارد البشرية',
}

const comments: RequestComment[] = [
    {
        id: 'rc-1',
        body: 'أنهينا المراجعة ونرفق المذكرة النهائية.',
        is_internal: false,
        is_system: false,
        created_at: '2026-08-05T09:00:00.000000Z',
        author: { kind: 'staff', name: 'المستشار سعد', contact: null, position: null },
    },
]

const attachments: RequestAttachment[] = [
    {
        id: 'ra-1',
        name: 'المذكرة النهائية.pdf',
        file_type: 'pdf',
        file_size: 180_000,
        is_internal: false,
        uploader: 'المستشار سعد',
        is_client_upload: false,
        created_at: '2026-08-05T09:10:00.000000Z',
        download_url: '/portal/requests/lr-uuid-1/attachments/ra-1/download',
    },
]

const defaultProps = {
    request,
    comments,
    attachments,
    contacts: [
        { id: 'ct-1', name: 'أحمد العتيبي', position: 'مدير الشؤون القانونية', is_primary: true },
    ],
    can:   { decide: true, withdraw: false, comment: true, attach: true },
    maxKb: 20480,
}

describe('Portal/Requests/Show', () => {
    it('renders the request identity as the company reads it', () => {
        render(<PortalRequestShow {...defaultProps} />)
        expect(screen.getByText('مذكرة رأي في تعديل لائحة الموارد البشرية')).toBeInTheDocument()
        expect(screen.getByText('LR-0087')).toBeInTheDocument()
    })

    /**
     * The seven internal statuses are folded into three: telling a client
     * «بانتظار الاعتماد الداخلي» describes a queue inside the firm that they have
     * no part in and cannot act on.
     */
    it('shows the folded client-facing status, not the internal one', () => {
        render(<PortalRequestShow {...defaultProps} />)
        expect(screen.getByText('بانتظار اعتمادكم')).toBeInTheDocument()
        expect(screen.queryByText('بانتظار الاعتماد الداخلي')).not.toBeInTheDocument()
    })

    it('offers the decision only while the request is actually waiting on them', () => {
        render(<PortalRequestShow {...defaultProps} />)
        expect(screen.getByRole('button', { name: /اعتماد الطلب/ })).toBeInTheDocument()
        expect(screen.getByRole('button', { name: /إرجاع مع ملاحظات/ })).toBeInTheDocument()
    })

    it('withholds the decision buttons on a request nobody asked them to approve', () => {
        render(
            <PortalRequestShow
                {...defaultProps}
                request={{ ...request, status: 'in_progress' }}
                can={{ ...defaultProps.can, decide: false }}
            />,
        )
        expect(screen.queryByRole('button', { name: /اعتماد الطلب/ })).not.toBeInTheDocument()
        expect(screen.getByText('جارٍ العمل عليه')).toBeInTheDocument()
    })

    /** Bounded to work the office has not started — otherwise it discards it. */
    it('offers withdrawal only before the office picks the request up', () => {
        render(
            <PortalRequestShow
                {...defaultProps}
                request={{ ...request, status: 'new' }}
                can={{ decide: false, withdraw: true, comment: true, attach: true }}
            />,
        )
        expect(screen.getByRole('button', { name: /سحب الطلب/ })).toBeInTheDocument()
        expect(screen.getByText(/لم يبدأ المكتب العمل على هذا الطلب بعد/)).toBeInTheDocument()
    })

    it('hides withdrawal once the office is working on it', () => {
        render(<PortalRequestShow {...defaultProps} />)
        expect(screen.queryByRole('button', { name: /سحب الطلب/ })).not.toBeInTheDocument()
    })

    it('renders the timeline and the shared attachments', () => {
        render(<PortalRequestShow {...defaultProps} />)
        expect(screen.getByText('أنهينا المراجعة ونرفق المذكرة النهائية.')).toBeInTheDocument()
        expect(screen.getByText('المذكرة النهائية.pdf')).toBeInTheDocument()
    })

    /**
     * The switch does not exist on this side at all — and neither does the
     * server-side field. Two guards, and this is the one an operator can see.
     */
    it('never offers the internal switch to a company', () => {
        render(<PortalRequestShow {...defaultProps} />)
        expect(screen.queryByRole('switch', { name: 'تعليق داخلي' })).not.toBeInTheDocument()
        expect(screen.getByText(/سيصل تعليقكم إلى المكتب مباشرة/)).toBeInTheDocument()
    })

    /** The company never publishes or deletes — it only sees what was shared. */
    it('never offers the publish or delete controls to a company', () => {
        render(<PortalRequestShow {...defaultProps} />)
        expect(screen.queryByRole('button', { name: /مشاركة/ })).not.toBeInTheDocument()
        expect(screen.queryByRole('button', { name: /حذف/ })).not.toBeInTheDocument()
        expect(screen.getByRole('link', { name: /تنزيل المذكرة النهائية.pdf/ })).toBeInTheDocument()
    })

    it('names the representative who submitted the request', () => {
        render(<PortalRequestShow {...defaultProps} />)
        expect(screen.getAllByText(/أحمد العتيبي/).length).toBeGreaterThanOrEqual(1)
    })

    /** Their own attribution, read back — it is what they typed on submission. */
    it('reads the requesting department back to the company', () => {
        render(<PortalRequestShow {...defaultProps} />)
        expect(screen.getByText('الإدارة الطالبة')).toBeInTheDocument()
        expect(screen.getByText('الموارد البشرية')).toBeInTheDocument()
    })

    it('omits the department row entirely when there is none', () => {
        render(
            <PortalRequestShow
                {...defaultProps}
                request={{ ...request, requesting_department: null }}
            />,
        )
        expect(screen.queryByText('الإدارة الطالبة')).not.toBeInTheDocument()
    })
})
