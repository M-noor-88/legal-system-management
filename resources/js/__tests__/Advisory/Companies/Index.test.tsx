import { render, screen } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import AdvisoryCompaniesIndex from '@/Pages/Advisory/Companies/Index'
import type { AdvisoryCompanyRow } from '@/types/models'

vi.mock('@inertiajs/react', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@inertiajs/react')>()
    return {
        ...actual,
        Head: () => null,
        usePage: vi.fn(() => ({
            props: {
                auth: { user: { id: 'u-uuid-1', name: 'مدير', role: 'office_manager', is_active: true } },
                flash: {},
                lookups: {},
            },
            url: '/advisory/companies',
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

const healthy: AdvisoryCompanyRow = {
    id:                     'c-uuid-1',
    type:                   'company',
    name:                   'عبدالرحمن الفيصل',
    national_id:            null,
    company_name:           'شركة الفيصلية للتجارة',
    commercial_reg:         '1010234567',
    tax_number:             '300012345600003',
    authorized_person:      'عبدالرحمن الفيصل',
    phone:                  '+966501112233',
    email:                  'info@alfaisaliah.sa',
    city:                   'riyadh',
    status:                 'active',
    portal_active:          true,
    email_enabled:          true,
    whatsapp_enabled:       false,
    sms_enabled:            false,
    notes:                  null,
    created_at:             '2026-01-05T09:00:00.000000Z',
    updated_at:             '2026-01-05T09:00:00.000000Z',
    contacts_count:         2,
    legal_team_count:       2,
    open_requests_count:    3,
    overdue_requests_count: 1,
    last_request_at:        '2026-07-20T09:00:00.000000Z',
    contacts:               [{ id: 'ct-1', client_id: 'c-uuid-1', name: 'أحمد العتيبي', position: 'مدير الشؤون القانونية' }],
    can:                    { manage: true },
}

/** The company the screen exists to surface: nobody owns it, nobody represents it. */
const neglected: AdvisoryCompanyRow = {
    ...healthy,
    id:                     'c-uuid-2',
    company_name:           'مؤسسة نجد الحديثة',
    commercial_reg:         null,
    contacts_count:         0,
    legal_team_count:       0,
    open_requests_count:    0,
    overdue_requests_count: 0,
    last_request_at:        null,
    contacts:               [],
    can:                    { manage: false },
}

const defaultFilters = {
    search: null,
    status: null,
    city: null,
    risk: null,
    mine: null,
    sort: 'company_name',
    dir: 'asc' as const,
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
    companies: makePaginated([healthy]),
    filters: defaultFilters,
    cities: [{ value: 'riyadh', name: 'الرياض' }, { value: 'jeddah', name: 'جدة' }],
    stats: { total: 2, noTeam: 1, noContacts: 1, overdue: 1 },
    perPageOptions: [15, 25, 50],
    canCreate: true,
}

describe('Advisory/Companies/Index', () => {
    it('renders the page heading', () => {
        render(<AdvisoryCompaniesIndex {...defaultProps} />)
        expect(screen.getAllByText('الشركات').length).toBeGreaterThanOrEqual(1)
    })

    it('identifies a row by its trade name and registration number', () => {
        render(<AdvisoryCompaniesIndex {...defaultProps} />)
        expect(screen.getByText('شركة الفيصلية للتجارة')).toBeInTheDocument()
        expect(screen.getByText('1010234567')).toBeInTheDocument()
    })

    it('shows the primary representative with their position', () => {
        render(<AdvisoryCompaniesIndex {...defaultProps} />)
        expect(screen.getByText('أحمد العتيبي')).toBeInTheDocument()
        expect(screen.getByText('مدير الشؤون القانونية')).toBeInTheDocument()
    })

    // The two silent failures: neither shows up anywhere else until somebody
    // notices, which is the whole reason they get a tone here.
    it('flags a company with no representative rather than leaving a dash', () => {
        render(<AdvisoryCompaniesIndex {...defaultProps} companies={makePaginated([neglected])} />)
        expect(screen.getByText('لا يوجد ممثل')).toBeInTheDocument()
    })

    it('flags a company nobody in the firm owns', () => {
        render(<AdvisoryCompaniesIndex {...defaultProps} companies={makePaginated([neglected])} />)
        expect(screen.getByText('بلا فريق')).toBeInTheDocument()
    })

    it('says "no activity" instead of an empty cell when a company never asked for anything', () => {
        render(<AdvisoryCompaniesIndex {...defaultProps} companies={makePaginated([neglected])} />)
        expect(screen.getByText('لا نشاط')).toBeInTheDocument()
    })

    it('renders the four portfolio stats', () => {
        render(<AdvisoryCompaniesIndex {...defaultProps} />)
        expect(screen.getByText('إجمالي الشركات')).toBeInTheDocument()
        expect(screen.getByText('بلا فريق قانوني')).toBeInTheDocument()
        expect(screen.getByText('بلا ممثلين')).toBeInTheDocument()
        expect(screen.getByText('عليها عمل متأخر')).toBeInTheDocument()
    })

    it('renders the status, city and "my companies" filters', () => {
        render(<AdvisoryCompaniesIndex {...defaultProps} />)
        expect(screen.getByText('جميع الحالات')).toBeInTheDocument()
        expect(screen.getByText('جميع المدن')).toBeInTheDocument()
        expect(screen.getByRole('button', { name: /شركاتي/ })).toBeInTheDocument()
    })

    it('renders an active-filter chip that can be removed', () => {
        render(
            <AdvisoryCompaniesIndex
                {...defaultProps}
                filters={{ ...defaultFilters, risk: 'no_contacts' }}
            />,
        )
        expect(screen.getAllByText('بلا ممثلين').length).toBeGreaterThanOrEqual(2) // stat + chip
        expect(screen.getByRole('button', { name: 'مسح الكل' })).toBeInTheDocument()
    })

    it('renders the empty state when there are no companies and no filters', () => {
        render(<AdvisoryCompaniesIndex {...defaultProps} companies={makePaginated([])} />)
        expect(screen.getByText('لا توجد شركات بعد')).toBeInTheDocument()
    })

    it('renders a distinct filtered-empty state that echoes the search term', () => {
        render(
            <AdvisoryCompaniesIndex
                {...defaultProps}
                companies={makePaginated([])}
                filters={{ ...defaultFilters, search: 'نجد' }}
            />,
        )
        expect(screen.getByText('لا نتائج لـ «نجد»')).toBeInTheDocument()
        expect(screen.getByRole('button', { name: /مسح كل عوامل التصفية/ })).toBeInTheDocument()
    })

    it('shows the range and total in the pager', () => {
        render(<AdvisoryCompaniesIndex {...defaultProps} />)
        expect(screen.getByText('1–1')).toBeInTheDocument()
    })

    it('links each row to its legal file', () => {
        render(<AdvisoryCompaniesIndex {...defaultProps} />)
        expect(screen.getByRole('link', { name: /فتح الملف القانوني لـ شركة الفيصلية للتجارة/ }))
            .toHaveAttribute('href', '/advisory/companies/c-uuid-1')
    })
})
