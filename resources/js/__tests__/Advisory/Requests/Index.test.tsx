import { render, screen } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import AdvisoryRequestsIndex from '@/Pages/Advisory/Requests/Index'
import type { LegalRequest, LegalRequestAbilities } from '@/types/models'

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
                        { value: 'low', label: 'منخفضة', color: 'slate' },
                    ],
                    legal_request_type: [
                        { value: 'consultation', label: 'استشارة', color: 'blue' },
                        { value: 'contract_review', label: 'مراجعة عقد', color: 'violet' },
                    ],
                },
            },
            url: '/advisory/requests',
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

const allow: LegalRequestAbilities = {
    update: true, assign: true, submit: true, approve: false, reject: false, cancel: true, convert: false,
}

const sampleRequest: LegalRequest = {
    id:                       'lr-uuid-1',
    request_number:           'LR-0087',
    client_id:                'c-uuid-1',
    contact_id:               'ct-uuid-1',
    type:                     'contract_review',
    priority:                 'high',
    status:                   'in_progress',
    source:                   'staff',
    subject:                  'مراجعة عقد توريد مواد بناء',
    description:              null,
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
    contact:                  { id: 'ct-uuid-1', name: 'أحمد العتيبي', position: 'مدير الشؤون القانونية' },
    assignee:                 { id: 'u-uuid-2', name: 'المستشار سعد' },
    can:                      allow,
}

const unassignedRequest: LegalRequest = {
    ...sampleRequest,
    id: 'lr-uuid-2',
    request_number: 'LR-0088',
    status: 'new',
    assigned_to: null,
    assignee: null,
    source: 'portal',
    can: { ...allow, submit: false },
}

const defaultFilters = {
    search: null,
    status: null,
    client_id: null,
    type: null,
    priority: null,
    assigned_to: null,
    unassigned: null,
    due: null,
    sort: 'created_at',
    dir: 'desc' as const,
    per_page: 25,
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
    requests: makePaginated([sampleRequest]),
    filters: defaultFilters,
    users: [{ id: 'u-uuid-2', name: 'المستشار سعد' }],
    statuses: [
        { value: 'new',            name: 'جديد' },
        { value: 'in_progress',    name: 'قيد التنفيذ' },
        { value: 'under_review',   name: 'بانتظار الاعتماد الداخلي' },
        { value: 'pending_client', name: 'بانتظار اعتماد الشركة' },
        { value: 'completed',      name: 'منجز' },
        { value: 'converted',      name: 'محوّل إلى قضية' },
        { value: 'cancelled',      name: 'ملغى' },
    ],
    statusCounts: { all: 1, new: 0, in_progress: 1, under_review: 0, pending_client: 0, completed: 0, converted: 0, cancelled: 0 },
    stats: { total: 1, unassigned: 0, overdue: 0, pendingReview: 0 },
    perPageOptions: [15, 25, 50],
    canCreate: true,
    canSeeUnassigned: true,
}

/**
 * The stat strip, by structure rather than by text.
 *
 * Several labels legitimately appear twice on the page — «بانتظار الاعتماد
 * الداخلي» is both a stat and a status tab — so a bare text query is ambiguous.
 * Stats are plain buttons; tabs carry role="tab", which getAllByRole('button')
 * excludes.
 */
function statCardLabels(): string[] {
    return screen
        .getAllByRole('button')
        .filter((b) => b.getAttribute('aria-pressed') !== null && b.querySelector('.tabular-nums'))
        .map((b) => b.querySelector('span > span')?.textContent ?? '')
}

describe('Advisory/Requests/Index', () => {
    it('renders the page heading', () => {
        render(<AdvisoryRequestsIndex {...defaultProps} />)
        expect(screen.getAllByText('الطلبات القانونية').length).toBeGreaterThanOrEqual(1)
    })

    it('renders the row identity: the number staff quote aloud, then the subject', () => {
        render(<AdvisoryRequestsIndex {...defaultProps} />)
        expect(screen.getByText('LR-0087')).toBeInTheDocument()
        expect(screen.getByText('مراجعة عقد توريد مواد بناء')).toBeInTheDocument()
    })

    it('renders the company and the requesting representative in one cell', () => {
        render(<AdvisoryRequestsIndex {...defaultProps} />)
        expect(screen.getByText('شركة الفهد للمقاولات')).toBeInTheDocument()
        expect(screen.getByText('أحمد العتيبي')).toBeInTheDocument()
    })

    it('renders the type, priority and status as badges', () => {
        render(<AdvisoryRequestsIndex {...defaultProps} />)
        expect(screen.getAllByText('مراجعة عقد').length).toBeGreaterThanOrEqual(1)
        expect(screen.getAllByText('عالية').length).toBeGreaterThanOrEqual(1)
        expect(screen.getAllByText('قيد التنفيذ').length).toBeGreaterThanOrEqual(1)
    })

    // The risk this screen exists to surface: nobody owns this request, and it
    // is invisible to every scope-'own' adviser until somebody hands it out.
    it('labels an unassigned row rather than leaving a silent dash', () => {
        render(<AdvisoryRequestsIndex {...defaultProps} requests={makePaginated([unassignedRequest])} />)
        expect(screen.getByText('غير مُسنَد')).toBeInTheDocument()
    })

    it('flags a request that came in through the company portal', () => {
        render(<AdvisoryRequestsIndex {...defaultProps} requests={makePaginated([unassignedRequest])} />)
        expect(screen.getByText('من البوابة')).toBeInTheDocument()
    })

    it('renders the four pipeline stats', () => {
        render(<AdvisoryRequestsIndex {...defaultProps} />)
        expect(statCardLabels()).toEqual([
            'إجمالي الطلبات', 'غير مُسنَدة', 'متأخرة عن الاستحقاق', 'بانتظار الاعتماد الداخلي',
        ])
    })

    // A scope-'own' adviser can never see an unassigned row, so the box could
    // only ever read zero for them — the server withholds it and so must the UI.
    it('replaces the unassigned box when the viewer cannot see unassigned rows', () => {
        render(<AdvisoryRequestsIndex {...defaultProps} canSeeUnassigned={false} />)
        const labels = statCardLabels()
        expect(labels).not.toContain('غير مُسنَدة')
        expect(labels).toContain('قيد التنفيذ')
    })

    it('renders a status tab per status plus "all", with counts', () => {
        render(<AdvisoryRequestsIndex {...defaultProps} />)
        const tabs = screen.getAllByRole('tab')
        expect(tabs).toHaveLength(8) // الكل + seven statuses
        expect(tabs[0]).toHaveAttribute('aria-selected', 'true')
    })

    it('renders the type, priority and due-window filters', () => {
        render(<AdvisoryRequestsIndex {...defaultProps} />)
        expect(screen.getByText('جميع الأنواع')).toBeInTheDocument()
        expect(screen.getByText('جميع الأولويات')).toBeInTheDocument()
        expect(screen.getByText('أي موعد استحقاق')).toBeInTheDocument()
    })

    it('renders the create link when the viewer may create', () => {
        render(<AdvisoryRequestsIndex {...defaultProps} />)
        expect(screen.getByRole('link', { name: (n) => n.includes('طلب جديد') })).toBeInTheDocument()
    })

    it('hides the create link when the viewer may not', () => {
        render(<AdvisoryRequestsIndex {...defaultProps} canCreate={false} />)
        expect(screen.queryByRole('link', { name: /طلب جديد/ })).not.toBeInTheDocument()
    })

    // Permission-shaped, not permission-disabled: an action the server would
    // refuse is not rendered at all.
    it('hides row actions the server did not grant', () => {
        const denied = { update: false, assign: false, submit: false, approve: false, reject: false, cancel: false, convert: false }
        render(
            <AdvisoryRequestsIndex
                {...defaultProps}
                requests={makePaginated([{ ...unassignedRequest, can: denied }])}
            />,
        )
        expect(screen.queryByRole('button', { name: /إسناد الطلب/ })).not.toBeInTheDocument()
        expect(screen.queryByRole('link', { name: /تعديل الطلب/ })).not.toBeInTheDocument()
    })

    it('offers assignment inline on an unassigned row', () => {
        render(<AdvisoryRequestsIndex {...defaultProps} requests={makePaginated([unassignedRequest])} />)
        expect(screen.getByRole('button', { name: /إسناد الطلب LR-0088/ })).toBeInTheDocument()
    })

    it('offers approval inline once the request is under review, and only to an approver', () => {
        const underReview = {
            ...sampleRequest,
            status: 'under_review',
            can: { ...allow, submit: false, approve: true, reject: true },
        }
        render(<AdvisoryRequestsIndex {...defaultProps} requests={makePaginated([underReview])} />)
        expect(screen.getByRole('button', { name: /اعتماد الطلب LR-0087/ })).toBeInTheDocument()
    })

    it('renders the empty state when there are no requests and no filters', () => {
        render(<AdvisoryRequestsIndex {...defaultProps} requests={makePaginated([])} />)
        expect(screen.getByText('لا توجد طلبات قانونية بعد')).toBeInTheDocument()
    })

    it('renders a distinct filtered-empty state that echoes the search term', () => {
        render(
            <AdvisoryRequestsIndex
                {...defaultProps}
                requests={makePaginated([])}
                filters={{ ...defaultFilters, search: 'توريد' }}
            />,
        )
        expect(screen.getByText('لا نتائج لـ «توريد»')).toBeInTheDocument()
        expect(screen.getByRole('button', { name: /مسح كل عوامل التصفية/ })).toBeInTheDocument()
    })

    it('shows the range and total in the pager', () => {
        render(<AdvisoryRequestsIndex {...defaultProps} />)
        expect(screen.getByText('1–1')).toBeInTheDocument()
    })

    it('renders the due date without shifting it a day west of UTC', () => {
        render(<AdvisoryRequestsIndex {...defaultProps} />)
        const expected = new Date(2026, 8, 1).toLocaleDateString('ar-SA', {
            year: 'numeric', month: 'short', day: 'numeric',
        })
        expect(screen.getByText(expected)).toBeInTheDocument()
    })

    it('renders a dash rather than a blank cell when a request has no deadline', () => {
        render(
            <AdvisoryRequestsIndex
                {...defaultProps}
                requests={makePaginated([{ ...sampleRequest, due_date: null }])}
            />,
        )
        expect(screen.getAllByText('—').length).toBeGreaterThanOrEqual(1)
    })
})
