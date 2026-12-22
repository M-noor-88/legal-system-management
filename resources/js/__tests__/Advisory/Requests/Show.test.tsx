import { render, screen, within } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import AdvisoryRequestShow from '@/Pages/Advisory/Requests/Show'
import type { LegalRequest, LegalRequestAbilities, RequestAttachment, RequestComment, Task } from '@/types/models'

/** Which deferred props the current render is pretending have landed. */
const loadedProps = new Set<string>()

function withLoaded(...keys: string[]) {
    loadedProps.clear()
    keys.forEach((k) => loadedProps.add(k))
}

vi.mock('@inertiajs/react', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@inertiajs/react')>()
    return {
        ...actual,
        Head: () => null,
        // Deferred renders its children once the prop has arrived, and the
        // fallback while it has not. The prop is what the page reads, so the
        // stub mirrors that: children when defined, fallback otherwise.
        Deferred: ({ children, fallback, data }: {
            children: React.ReactNode
            fallback: React.ReactNode
            data: string | string[]
        }) => {
            const keys = Array.isArray(data) ? data : [data]
            return keys.every((k) => loadedProps.has(k)) ? <>{children}</> : <>{fallback}</>
        },
        useForm: vi.fn(() => ({
            data: { body: '', is_internal: false, contact_id: '', file: null, is_shared: false },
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
                    task_priority: [
                        { value: 'high', label: 'عالية', color: 'rose' },
                        { value: 'medium', label: 'متوسطة', color: 'amber' },
                    ],
                    legal_request_type: [
                        { value: 'contract_review', label: 'مراجعة عقد', color: 'violet' },
                    ],
                },
            },
            url: '/advisory/requests/lr-uuid-1',
        })),
        router: { visit: vi.fn(), get: vi.fn(), post: vi.fn(), reload: vi.fn(), on: vi.fn(() => vi.fn()) },
    }
})

const allow: LegalRequestAbilities = {
    update: true, assign: true, submit: true, approve: false, reject: false, cancel: true, convert: false,
    sendToClient: false, comment: true, commentInternal: true, attach: true, manageAttachments: true,
}

const sampleComments: RequestComment[] = [
    {
        id: 'rc-1',
        body: 'راجعنا البند الثالث وسنوافيكم غداً',
        is_internal: false,
        is_system: false,
        created_at: '2026-08-02T09:00:00.000000Z',
        author: { kind: 'staff', name: 'المستشار سعد', contact: null, position: null },
    },
    {
        id: 'rc-2',
        body: 'الصياغة تحتاج مراجعة قبل إرسالها',
        is_internal: true,
        is_system: false,
        created_at: '2026-08-02T10:00:00.000000Z',
        author: { kind: 'staff', name: 'مدير المكتب', contact: null, position: null },
    },
    {
        id: 'rc-3',
        body: 'أُرسل الطلب للمراجعة الداخلية',
        is_internal: true,
        is_system: true,
        created_at: '2026-08-02T11:00:00.000000Z',
        author: { kind: 'system', name: 'النظام', contact: null, position: null },
    },
]

const sampleAttachments: RequestAttachment[] = [
    {
        id: 'ra-1',
        name: 'مسودة العقد.pdf',
        file_type: 'pdf',
        file_size: 240_000,
        is_internal: true,
        uploader: 'المستشار سعد',
        is_client_upload: false,
        created_at: '2026-08-02T09:30:00.000000Z',
        download_url: '/advisory/requests/lr-uuid-1/attachments/ra-1/download',
    },
]

const baseRequest: LegalRequest & { tasks: Task[] } = {
    id:                       'lr-uuid-1',
    request_number:           'LR-0087',
    client_id:                'c-uuid-1',
    contact_id:               'ct-uuid-1',
    type:                     'contract_review',
    priority:                 'high',
    status:                   'in_progress',
    source:                   'staff',
    subject:                  'مراجعة عقد توريد مواد بناء',
    description:              'مراجعة البنود الجزائية وشرط التحكيم.',
    requesting_department:    'إدارة المشتريات',
    assigned_to:              'u-uuid-2',
    requested_by:             'u-uuid-1',
    due_date:                 '2026-09-01',
    expected_days:            5,
    requires_client_approval: false,
    approved_by:              null,
    approved_at:              null,
    rejection_reason:         null,
    case_id:                  null,
    created_at:               '2026-08-01T09:00:00.000000Z',
    client:                   { id: 'c-uuid-1', name: 'شركة الفهد', company_name: 'شركة الفهد للمقاولات', type: 'company' },
    contact:                  { id: 'ct-uuid-1', name: 'أحمد العتيبي', position: 'مدير الشؤون القانونية', phone: '+966500000000', email: 'a@fahd.sa' },
    assignee:                 { id: 'u-uuid-2', name: 'المستشار سعد' },
    requester:                { id: 'u-uuid-1', name: 'مدير المكتب' },
    approver:                 null,
    case:                     null,
    tasks:                    [],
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
    request: baseRequest,
    progress: { total: 0, completed: 0 },
    counts: { comments: 3, attachments: 1 },
    activities: [],
    can: allow,
    users: [{ id: 'u-uuid-2', name: 'المستشار سعد' }],
}

/** The URL carries the tab, so this is also how a pasted deep link is reproduced. */
function openTab(key: string) {
    window.history.replaceState({}, '', `/advisory/requests/lr-uuid-1?tab=${key}`)
}

function resetUrl() {
    window.history.replaceState({}, '', '/advisory/requests/lr-uuid-1')
}

describe('Advisory/Requests/Show', () => {
    it('renders the masthead identity: eyebrow, subject and markers', () => {
        withLoaded()
        render(<AdvisoryRequestShow {...defaultProps} />)
        expect(screen.getByText('طلب قانوني — مراجعة عقد')).toBeInTheDocument()
        expect(screen.getByText('مراجعة عقد توريد مواد بناء')).toBeInTheDocument()
        expect(screen.getAllByText('قيد التنفيذ').length).toBeGreaterThanOrEqual(1)
        expect(screen.getByText('أولوية عالية')).toBeInTheDocument()
    })

    it('puts the request number in the breadcrumb and the registry strip', () => {
        render(<AdvisoryRequestShow {...defaultProps} />)
        // Deliberately in both places: the breadcrumb identifies the page, the
        // registry strip is what staff copy onto outgoing documents.
        expect(screen.getAllByText('LR-0087')).toHaveLength(2)
        expect(screen.getByRole('button', { name: 'نسخ رقم الطلب' })).toBeInTheDocument()
    })

    // They shipped in S5, so the «قريباً» chip is gone and both are live.
    it('renders five live tabs, none of them still marked «قريباً»', () => {
        withLoaded()
        render(<AdvisoryRequestShow {...defaultProps} />)

        expect(screen.getAllByRole('tab')).toHaveLength(5)
        expect(screen.queryByText('قريباً')).not.toBeInTheDocument()
        expect(screen.getByText('التعليقات').closest('[role="tab"]')).not.toHaveAttribute('aria-disabled')
    })

    /**
     * The badges come from the immediate `counts` prop, so they are right on the
     * first paint — while the arrays behind them are still in flight.
     */
    it('takes its tab counts from the immediate payload, not the deferred arrays', () => {
        withLoaded()
        render(<AdvisoryRequestShow {...defaultProps} comments={undefined} attachments={undefined} />)

        expect(screen.getByText('التعليقات').closest('[role="tab"]')?.textContent).toContain('3')
        expect(screen.getByText('المرفقات').closest('[role="tab"]')?.textContent).toContain('1')
    })

    it('shows a skeleton while the deferred tabs are still in flight', () => {
        withLoaded()   // nothing has landed yet
        openTab('comments')

        render(<AdvisoryRequestShow {...defaultProps} />)

        expect(screen.getAllByText('جارٍ التحميل…').length).toBeGreaterThanOrEqual(1)
        expect(screen.queryByText('راجعنا البند الثالث وسنوافيكم غداً')).not.toBeInTheDocument()

        resetUrl()
    })

    it('renders the timeline once the deferred props land', () => {
        withLoaded('comments', 'attachments')
        openTab('comments')

        render(<AdvisoryRequestShow {...defaultProps} comments={sampleComments} attachments={sampleAttachments} />)

        expect(screen.getByText('راجعنا البند الثالث وسنوافيكم غداً')).toBeInTheDocument()

        resetUrl()
    })

    /**
     * ⭐ The one thing this screen must never let a reader get wrong. Staff who
     * cannot tell an internal note apart at a glance will eventually type an
     * internal assessment into a client-facing box.
     */
    it('marks an internal comment as one the company cannot see', () => {
        withLoaded('comments', 'attachments')
        openTab('comments')

        render(<AdvisoryRequestShow {...defaultProps} comments={sampleComments} attachments={sampleAttachments} />)

        expect(screen.getByText(/داخلي — لا تراه الشركة/)).toBeInTheDocument()

        resetUrl()
    })

    it('renders a system entry as an event rather than as somebody talking', () => {
        withLoaded('comments', 'attachments')
        openTab('comments')

        render(<AdvisoryRequestShow {...defaultProps} comments={sampleComments} attachments={sampleAttachments} />)

        // Scoped to the row, not the document: the bare word «النظام» is also a
        // sidebar group heading, so an unscoped query would prove nothing.
        const systemRow = screen.getByText('أُرسل الطلب للمراجعة الداخلية').closest('li')!
        const humanRow  = screen.getByText('راجعنا البند الثالث وسنوافيكم غداً').closest('li')!

        // A human comment is attributed; an event is not — it IS the record.
        expect(within(humanRow).getByText('المستشار سعد')).toBeInTheDocument()
        expect(within(systemRow).queryByText('النظام')).not.toBeInTheDocument()

        resetUrl()
    })

    it('flags an attachment the company cannot see, and offers to publish it', () => {
        withLoaded('comments', 'attachments')
        openTab('attachments')

        render(<AdvisoryRequestShow {...defaultProps} comments={sampleComments} attachments={sampleAttachments} />)

        expect(screen.getByText('مسودة العقد.pdf')).toBeInTheDocument()
        expect(screen.getByText('داخلي')).toBeInTheDocument()
        expect(screen.getByRole('button', { name: /مشاركة مسودة العقد.pdf مع الشركة/ })).toBeInTheDocument()

        resetUrl()
    })

    // Permission-shaped: an action the server would refuse is not rendered.
    it('withholds the publish and delete controls from a viewer without manage', () => {
        withLoaded('comments', 'attachments')
        openTab('attachments')

        render(
            <AdvisoryRequestShow
                {...defaultProps}
                comments={sampleComments}
                attachments={sampleAttachments}
                can={{ ...allow, manageAttachments: false }}
            />,
        )

        expect(screen.queryByRole('button', { name: /مشاركة/ })).not.toBeInTheDocument()
        expect(screen.queryByRole('button', { name: /حذف/ })).not.toBeInTheDocument()

        resetUrl()
    })

    it('withholds the internal switch from a viewer who may not use it', () => {
        withLoaded('comments', 'attachments')
        openTab('comments')

        render(
            <AdvisoryRequestShow
                {...defaultProps}
                comments={sampleComments}
                attachments={sampleAttachments}
                can={{ ...allow, commentInternal: false }}
            />,
        )

        expect(screen.queryByRole('switch', { name: 'تعليق داخلي' })).not.toBeInTheDocument()

        resetUrl()
    })

    it('offers the next transition as the single primary action', () => {
        withLoaded()
        render(<AdvisoryRequestShow {...defaultProps} />)
        expect(screen.getByRole('button', { name: /إرسال للمراجعة/ })).toBeInTheDocument()
        // Approval is not this viewer's to give.
        expect(screen.queryByRole('button', { name: /اعتماد وإنجاز/ })).not.toBeInTheDocument()
    })

    it('offers approval and return only to a viewer who holds them', () => {
        withLoaded()
        render(
            <AdvisoryRequestShow
                {...defaultProps}
                request={{ ...baseRequest, status: 'under_review' }}
                can={{ ...allow, submit: false, approve: true, reject: true }}
            />,
        )
        expect(screen.getByRole('button', { name: /اعتماد وإنجاز/ })).toBeInTheDocument()
        expect(screen.getByRole('button', { name: /إرجاع للتنفيذ/ })).toBeInTheDocument()
    })

    /**
     * Conversion stays in the menu however available it is: the primary slot
     * names what comes NEXT in the ordinary life of a request, and becoming a
     * case is the rare exit, not the expected one.
     */
    it('offers conversion from the menu, never as the primary action', async () => {
        withLoaded()
        const { default: userEvent } = await import('@testing-library/user-event')

        render(<AdvisoryRequestShow {...defaultProps} can={{ ...allow, convert: true }} />)

        // The primary slot still belongs to the next transition.
        expect(screen.getByRole('button', { name: /إرسال للمراجعة/ })).toBeInTheDocument()

        await userEvent.click(screen.getByRole('button', { name: /إجراءات أخرى/ }))
        expect(screen.getByRole('menuitem', { name: /تحويل إلى قضية/ })).toBeInTheDocument()
    })

    it('hides conversion entirely when the server withheld it', async () => {
        withLoaded()
        const { default: userEvent } = await import('@testing-library/user-event')

        render(<AdvisoryRequestShow {...defaultProps} can={{ ...allow, convert: false }} />)

        await userEvent.click(screen.getByRole('button', { name: /إجراءات أخرى/ }))
        expect(screen.queryByRole('menuitem', { name: /تحويل إلى قضية/ })).not.toBeInTheDocument()
    })

    /**
     * When a request needs the company's sign-off, completing it internally is
     * the wrong next step rather than merely another one — so sending it out
     * takes the single primary slot.
     */
    it('promotes «إرسال لاعتماد الشركة» over internal approval when the flag is set', () => {
        withLoaded()
        render(
            <AdvisoryRequestShow
                {...defaultProps}
                request={{ ...baseRequest, status: 'under_review', requires_client_approval: true }}
                can={{ ...allow, submit: false, approve: true, reject: true, sendToClient: true }}
            />,
        )

        expect(screen.getByRole('button', { name: /إرسال لاعتماد الشركة/ })).toBeInTheDocument()
        // …and internal approval steps down rather than disappearing.
        expect(screen.queryByRole('button', { name: /^اعتماد وإنجاز$/ })).not.toBeInTheDocument()
    })

    /** The portal switch is off, so the server would refuse — do not offer it. */
    it('does not offer the client hand-off when the server withheld the ability', () => {
        withLoaded()
        render(
            <AdvisoryRequestShow
                {...defaultProps}
                request={{ ...baseRequest, status: 'under_review', requires_client_approval: true }}
                can={{ ...allow, submit: false, approve: true, sendToClient: false }}
            />,
        )

        expect(screen.queryByRole('button', { name: /إرسال لاعتماد الشركة/ })).not.toBeInTheDocument()
    })

    it('explains that a request sitting with the company needs nothing from the office', () => {
        withLoaded()
        render(
            <AdvisoryRequestShow
                {...defaultProps}
                request={{ ...baseRequest, status: 'pending_client', requires_client_approval: true }}
                can={{ ...allow, submit: false }}
            />,
        )

        expect(screen.getByText(/الطلب عند الشركة الآن/)).toBeInTheDocument()
    })

    it('warns that an unassigned request is invisible to every adviser', () => {
        withLoaded()
        render(
            <AdvisoryRequestShow
                {...defaultProps}
                request={{ ...baseRequest, status: 'new', assigned_to: null, assignee: null }}
            />,
        )
        expect(screen.getByText(/لم يُسنَد بعد/)).toBeInTheDocument()
    })

    it('surfaces the rejection reason after a request is sent back', () => {
        withLoaded()
        render(
            <AdvisoryRequestShow
                {...defaultProps}
                request={{ ...baseRequest, rejection_reason: 'ينقص سند نظامي للمادة الثالثة' }}
            />,
        )
        expect(screen.getByText(/ينقص سند نظامي للمادة الثالثة/)).toBeInTheDocument()
    })

    it('states who approved a completed request and when', () => {
        withLoaded()
        render(
            <AdvisoryRequestShow
                {...defaultProps}
                request={{
                    ...baseRequest,
                    status: 'completed',
                    approver: { id: 'u-uuid-1', name: 'مدير المكتب' },
                    approved_at: '2026-08-10T09:00:00.000000Z',
                }}
                can={{ ...allow, update: false, submit: false, cancel: false }}
            />,
        )
        expect(screen.getByText(/اعتُمد الطلب وأُغلق/)).toBeInTheDocument()
        expect(screen.getByText(/بواسطة مدير المكتب/)).toBeInTheDocument()
    })

    /**
     * `approved_by` is a foreign key on `users`, so a portal approval leaves it
     * null while `approved_at` is set. The screen must read the pair rather than
     * inventing a staff name — or silently dropping the credit.
     */
    it('credits the company when a completed request has a date but no staff approver', () => {
        withLoaded()
        render(
            <AdvisoryRequestShow
                {...defaultProps}
                request={{
                    ...baseRequest,
                    status: 'completed',
                    requires_client_approval: true,
                    approver: null,
                    approved_at: '2026-08-10T09:00:00.000000Z',
                }}
                can={{ ...allow, update: false, submit: false, cancel: false }}
            />,
        )
        expect(screen.getByText(/باعتماد الشركة/)).toBeInTheDocument()
    })

    it('explains that progress is derived when there are no tasks yet', () => {
        withLoaded()
        render(<AdvisoryRequestShow {...defaultProps} />)
        expect(screen.getByText(/لا مهام على هذا الطلب بعد/)).toBeInTheDocument()
    })

    it('renders the company card and the representative contact details', () => {
        withLoaded()
        render(<AdvisoryRequestShow {...defaultProps} />)
        expect(screen.getAllByText('شركة الفهد للمقاولات').length).toBeGreaterThanOrEqual(1)
        expect(screen.getAllByText('أحمد العتيبي').length).toBeGreaterThanOrEqual(1)
        expect(screen.getByText('+966500000000')).toBeInTheDocument()
    })

    it('renders the free-text requesting department', () => {
        withLoaded()
        render(<AdvisoryRequestShow {...defaultProps} />)
        expect(screen.getByText('إدارة المشتريات')).toBeInTheDocument()
    })

    /**
     * ⭐ Cancelling is offered in the header on the same `can.cancel` the list
     * rows use — and in exactly ONE place. An irreversible action behind two
     * different affordances on one screen is how it gets clicked by accident.
     */
    it('offers cancelling once, in the header, on the row ability', () => {
        withLoaded()
        render(<AdvisoryRequestShow {...defaultProps} />)

        expect(screen.getAllByRole('button', { name: /إلغاء الطلب/ })).toHaveLength(1)
    })

    it('withholds cancelling once the request can no longer move there', () => {
        withLoaded()
        render(<AdvisoryRequestShow {...defaultProps} can={{ ...allow, cancel: false }} />)

        expect(screen.queryByRole('button', { name: /إلغاء الطلب/ })).not.toBeInTheDocument()
    })
})
