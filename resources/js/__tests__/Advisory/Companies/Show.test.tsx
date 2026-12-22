import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, it, expect, vi } from 'vitest'
import AdvisoryCompanyShow from '@/Pages/Advisory/Companies/Show'
import type { AdvisoryCompanySummary, Client, ClientContact, ClientLegalTeamMember } from '@/types/models'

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
        usePage: vi.fn(() => ({
            props: {
                auth: { user: { id: 'u-uuid-1', name: 'مدير', role: 'office_manager', is_active: true } },
                flash: {},
                lookups: {},
            },
            url: '/advisory/companies/c-uuid-1',
        })),
        router: { visit: vi.fn(), get: vi.fn(), post: vi.fn(), delete: vi.fn(), reload: vi.fn(), on: vi.fn(() => vi.fn()) },
    }
})

/** Which deferred props the current render is pretending have landed. */
const loadedProps = new Set<string>()

function withLoaded(...keys: string[]) {
    loadedProps.clear()
    keys.forEach((k) => loadedProps.add(k))
}

const company = {
    id:                'c-uuid-1',
    type:              'company',
    name:              'عبدالرحمن الفيصل',
    national_id:       null,
    company_name:      'شركة الفيصلية للتجارة',
    commercial_reg:    '1010234567',
    tax_number:        '300012345600003',
    authorized_person: 'عبدالرحمن الفيصل',
    phone:             '+966501112233',
    email:             'info@alfaisaliah.sa',
    city:              'riyadh',
    status:            'active',
    portal_active:     true,
    email_enabled:     true,
    whatsapp_enabled:  false,
    sms_enabled:       false,
    notes:             'عميل مؤسسي — عقود توريد متعددة.',
    created_at:        '2026-01-05T09:00:00.000000Z',
    updated_at:        '2026-01-05T09:00:00.000000Z',
} as Client

const summary: AdvisoryCompanySummary = {
    requestsTotal: 4, requestsOpen: 3, requestsOverdue: 1, requestsUnassigned: 1,
    casesTotal: 2, contactsTotal: 2, teamTotal: 1, documentsTotal: 5,
    // S6 — the two tabs that stopped being «قريباً».
    contractsTotal: 3, contractsExpiring: 1, obligationsTotal: 2, obligationsOverdue: 1,
}

const contacts: ClientContact[] = [
    { id: 'ct-1', client_id: 'c-uuid-1', name: 'أحمد العتيبي', position: 'مدير الشؤون القانونية', phone: '+966501112233', email: 'a@f.sa', is_primary: true },
    { id: 'ct-2', client_id: 'c-uuid-1', name: 'ريم الدوسري', position: 'مديرة المشتريات', phone: null, email: null, is_primary: false },
]

const team: ClientLegalTeamMember[] = [
    { id: 'tm-1', client_id: 'c-uuid-1', user_id: 'u-uuid-2', role_in_team: 'مستشار رئيسي', user: { id: 'u-uuid-2', name: 'فيصل المحامي', role: 'lawyer' } },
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
    company,
    cityLabel: 'الرياض',
    summary,
    can: { manage: true, createRequest: true, viewAdmin: true, viewReport: true },
    contacts,
    team,
    assignableUsers: [{ id: 'u-uuid-2', name: 'فيصل المحامي' }],
    requests: [],
    documents: [],
}

describe('Advisory/Companies/Show', () => {
    it('renders the masthead identity', () => {
        withLoaded()
        render(<AdvisoryCompanyShow {...defaultProps} />)
        expect(screen.getByText('الملف القانوني للشركة')).toBeInTheDocument()
        expect(screen.getAllByText('شركة الفيصلية للتجارة').length).toBeGreaterThanOrEqual(1)
    })

    // The one line that stops `authorized_person` and `client_contacts` blurring.
    it('labels the registry field «المفوَّض بالتوقيع» and says what it is not for', () => {
        withLoaded()
        render(<AdvisoryCompanyShow {...defaultProps} />)
        expect(screen.getByText('المفوَّض بالتوقيع')).toBeInTheDocument()
        expect(screen.getByText(/كما في السجل التجاري/)).toBeInTheDocument()
    })

    /**
     * S6 activated the last two. Nothing on this file carries a «قريباً» chip
     * any more — a placeholder that outlives the thing it was standing in for
     * is a page promising less than the product delivers.
     */
    it('renders seven tabs, all of them live', () => {
        withLoaded()
        render(<AdvisoryCompanyShow {...defaultProps} />)

        const tabs = screen.getAllByRole('tab')
        expect(tabs).toHaveLength(7)

        expect(screen.getByText('عقود الشركة').closest('[role="tab"]')).not.toHaveAttribute('aria-disabled')
        expect(screen.getByText('الالتزامات').closest('[role="tab"]')).not.toHaveAttribute('aria-disabled')
        expect(screen.queryByText('قريباً')).not.toBeInTheDocument()
    })

    /** Their badges come from the immediate summary, like every other tab. */
    it('badges the two new tabs from the summary', () => {
        withLoaded()
        render(<AdvisoryCompanyShow {...defaultProps} />)

        expect(screen.getByText('عقود الشركة').closest('[role="tab"]')?.textContent).toContain('3')
        expect(screen.getByText('الالتزامات').closest('[role="tab"]')?.textContent).toContain('2')
    })

    it('takes its tab counts from the immediate summary, not the deferred arrays', () => {
        // Nothing has landed yet — the badges must still be right.
        withLoaded()
        render(<AdvisoryCompanyShow {...defaultProps} contacts={undefined} team={undefined} />)

        const contactsTab = screen.getByText('الممثلون').closest('[role="tab"]')
        expect(contactsTab?.textContent).toContain('2')
    })

    it('shows a skeleton while a deferred tab is still in flight', () => {
        withLoaded()   // nothing has landed yet
        // The tab lives in the URL, so this is also how a pasted deep link
        // reproduces the screen.
        window.history.replaceState({}, '', '/advisory/companies/c-uuid-1?tab=contacts')

        render(<AdvisoryCompanyShow {...defaultProps} />)

        expect(screen.getAllByText('جارٍ التحميل…').length).toBeGreaterThanOrEqual(1)
        // …and the real content is not on screen yet.
        expect(screen.queryByText('أحمد العتيبي')).not.toBeInTheDocument()

        window.history.replaceState({}, '', '/advisory/companies/c-uuid-1')
    })

    it('renders the representatives once the deferred prop lands', () => {
        withLoaded('contacts')
        window.history.replaceState({}, '', '/advisory/companies/c-uuid-1?tab=contacts')

        render(<AdvisoryCompanyShow {...defaultProps} />)

        expect(screen.getByText('أحمد العتيبي')).toBeInTheDocument()
        expect(screen.getByText('رئيسي')).toBeInTheDocument()
        expect(screen.getByRole('button', { name: /حذف أحمد العتيبي/ })).toBeInTheDocument()

        window.history.replaceState({}, '', '/advisory/companies/c-uuid-1')
    })

    it('warns that a company with no legal team is one nobody owns', () => {
        withLoaded()
        render(
            <AdvisoryCompanyShow
                {...defaultProps}
                summary={{ ...summary, teamTotal: 0 }}
            />,
        )
        expect(screen.getByText(/لم يُعيَّن أحد من المكتب على هذه الشركة/)).toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'عيّن الفريق' })).toBeInTheDocument()
    })

    it('warns that a company with no representatives cannot have its requests attributed', () => {
        withLoaded()
        render(
            <AdvisoryCompanyShow
                {...defaultProps}
                summary={{ ...summary, contactsTotal: 0 }}
            />,
        )
        expect(screen.getByText(/لا يوجد ممثلون مسجّلون/)).toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'أضف ممثلاً' })).toBeInTheDocument()
    })

    it('warns when an inactive client still has open work', () => {
        withLoaded()
        render(
            <AdvisoryCompanyShow
                {...defaultProps}
                company={{ ...company, status: 'suspended' } as Client}
            />,
        )
        expect(screen.getByText(/بينما لديها 3 طلباً مفتوحاً/)).toBeInTheDocument()
    })

    it('offers the request and administrative-file actions', () => {
        withLoaded()
        render(<AdvisoryCompanyShow {...defaultProps} />)
        expect(screen.getByRole('link', { name: /طلب جديد/ })).toHaveAttribute('href', '/advisory/requests/create?client_id=c-uuid-1')
        expect(screen.getByRole('link', { name: /الملف الإداري/ })).toHaveAttribute('href', '/clients/c-uuid-1')
    })

    it('renders the overview figures from the summary', () => {
        withLoaded()
        render(<AdvisoryCompanyShow {...defaultProps} />)
        expect(screen.getByText('طلبات مفتوحة')).toBeInTheDocument()
        expect(screen.getByText('غير مُسنَدة')).toBeInTheDocument()
    })

    // Permission-shaped: a viewer who cannot manage sees the file, not the levers.
    it('hides every management control from a viewer without `manage`', () => {
        withLoaded('contacts', 'team', 'assignableUsers')
        render(<AdvisoryCompanyShow {...defaultProps} can={{ manage: false, createRequest: false, viewAdmin: false, viewReport: false }} />)
        expect(screen.queryByRole('button', { name: /إضافة ممثل/ })).not.toBeInTheDocument()
        expect(screen.queryByRole('link', { name: /طلب جديد/ })).not.toBeInTheDocument()
    })

    /* ── The documents tab ──────────────────────────────────────────────────
     * The tab had no test at all while it showed one source. It now merges
     * three, each with its own download route and its own badge, so the thing
     * worth pinning is that a row renders as what it actually is.
     */

    const documents = [
        {
            key: 'case:d-1', source: 'case' as const, name: 'مذكرة الدفاع',
            file_type: 'pdf', file_size: 240_000, is_internal: null,
            created_at: '2026-08-05T09:00:00.000000Z',
            ref_label: 'C-0001', ref_href: '/cases/case-1',
            download_url: '/documents/d-1/download',
        },
        {
            key: 'request:a-1', source: 'request' as const, name: 'مسودة العقد',
            file_type: 'docx', file_size: 51_200, is_internal: true,
            created_at: '2026-08-04T09:00:00.000000Z',
            ref_label: 'LR-0042', ref_href: '/advisory/requests/lr-1',
            download_url: '/advisory/requests/lr-1/attachments/a-1/download',
        },
        {
            key: 'contract:ac-1', source: 'contract' as const, name: 'عقد التوريد.pdf',
            file_type: 'pdf', file_size: 1_048_576, is_internal: null,
            created_at: '2026-08-03T09:00:00.000000Z',
            ref_label: 'AC-014', ref_href: '/advisory/contracts/ac-1',
            download_url: '/advisory/contracts/ac-1/file/download',
        },
    ]

    function openDocuments(props: Record<string, unknown> = {}) {
        withLoaded('documents')
        return render(<AdvisoryCompanyShow {...defaultProps} documents={documents} {...props} />)
    }

    it('shows every source in the documents tab, each with its own badge', async () => {
        openDocuments()
        await userEvent.click(screen.getByRole('tab', { name: /المستندات/ }))

        expect(screen.getByText('مذكرة الدفاع')).toBeInTheDocument()
        expect(screen.getByText('مسودة العقد')).toBeInTheDocument()
        expect(screen.getByText('عقد التوريد.pdf')).toBeInTheDocument()

        expect(screen.getByText('قضية')).toBeInTheDocument()
        expect(screen.getByText('طلب')).toBeInTheDocument()
        expect(screen.getByText('عقد')).toBeInTheDocument()
    })

    it('points each row at its own download route', async () => {
        openDocuments()
        await userEvent.click(screen.getByRole('tab', { name: /المستندات/ }))

        const links = screen.getAllByRole('link', { name: 'تنزيل' })
        const hrefs = links.map((l) => l.getAttribute('href'))

        expect(hrefs).toEqual([
            '/documents/d-1/download',
            '/advisory/requests/lr-1/attachments/a-1/download',
            '/advisory/contracts/ac-1/file/download',
        ])
    })

    it('links every row back to the record it came from', async () => {
        openDocuments()
        await userEvent.click(screen.getByRole('tab', { name: /المستندات/ }))

        expect(screen.getByRole('link', { name: 'C-0001' })).toHaveAttribute('href', '/cases/case-1')
        expect(screen.getByRole('link', { name: 'LR-0042' })).toHaveAttribute('href', '/advisory/requests/lr-1')
        expect(screen.getByRole('link', { name: 'AC-014' })).toHaveAttribute('href', '/advisory/contracts/ac-1')
    })

    /** An office screen, so it is shown — but never without the marker. */
    it('marks the internal attachment and only that one', async () => {
        openDocuments()
        await userEvent.click(screen.getByRole('tab', { name: /المستندات/ }))

        expect(screen.getAllByText('داخلي')).toHaveLength(1)
    })

    it('renders human file sizes', async () => {
        openDocuments()
        await userEvent.click(screen.getByRole('tab', { name: /المستندات/ }))

        expect(screen.getByText('234 KB')).toBeInTheDocument()
        expect(screen.getByText('50 KB')).toBeInTheDocument()
        expect(screen.getByText('1.0 MB')).toBeInTheDocument()
    })

    /**
     * The empty state has to name the SCOPE, not just the absence: a team member
     * legitimately sees nothing here when the requests are assigned elsewhere,
     * and "لا مستندات" alone reads as a broken page.
     */
    it('explains why the tab can be empty for a legitimate viewer', async () => {
        withLoaded('documents')
        render(<AdvisoryCompanyShow {...defaultProps} documents={[]} />)
        await userEvent.click(screen.getByRole('tab', { name: /المستندات/ }))

        expect(screen.getByText('لا مستندات')).toBeInTheDocument()
        expect(screen.getByText(/ترى منها ما تسمح به صلاحيتك/)).toBeInTheDocument()
    })

    it('takes the tab badge from the summary, not from the loaded rows', () => {
        withLoaded()   // nothing landed yet
        render(<AdvisoryCompanyShow {...defaultProps} />)

        const tab = screen.getByRole('tab', { name: /المستندات/ })
        expect(tab).toHaveTextContent(String(summary.documentsTotal))
    })
})
