import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import AdvisoryContractEdit from '@/Pages/Advisory/Contracts/Edit'
import type { AdvisoryContract } from '@/types/models'

const formData: Record<string, unknown> = {
    client_id: 'c-uuid-1', title: 'عقد توريد أجهزة مكتبية', type: 'supply',
    counterparty: 'مؤسسة الرياض للتجارة', stage: 'archived',
    start_date: '2025-09-01', end_date: '2026-09-01', renewal_date: '',
    reminder_days: '30', notes: '', file: null,
    create_renewal_obligation: false, renewal_responsible_id: '',
}

const post      = vi.fn()
const transform = vi.fn()

vi.mock('@inertiajs/react', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@inertiajs/react')>()
    return {
        ...actual,
        Head: () => null,
        useForm: vi.fn(() => ({
            data: formData,
            setData: vi.fn(),
            post,
            transform,
            processing: false,
            errors: {},
            isDirty: false,
        })),
        usePage: vi.fn(() => ({
            props: {
                auth: { user: { id: 'u-uuid-1', name: 'مدير', role: 'office_manager', is_active: true } },
                flash: {},
                lookups: {
                    advisory_contract_type: [{ value: 'supply', label: 'توريد', color: 'blue' }],
                },
            },
            url: '/advisory/contracts/ac-uuid-1/edit',
        })),
        router: { visit: vi.fn(), get: vi.fn(), post: vi.fn(), reload: vi.fn(), on: vi.fn(() => vi.fn()) },
    }
})

const contract: AdvisoryContract = {
    id:              'ac-uuid-1',
    contract_number: 'AC-014',
    client_id:       'c-uuid-1',
    title:           'عقد توريد أجهزة مكتبية',
    // Archived on purpose: the stage this form is edited from must make no
    // difference to how it submits — it is the same route and the same verb.
    stage:           'archived',
    type:            'supply',
    counterparty:    'مؤسسة الرياض للتجارة',
    start_date:      '2025-09-01',
    end_date:        '2026-09-01',
    renewal_date:    null,
    reminder_days:   30,
    notes:           null,
    created_at:      '2025-09-01T09:00:00.000000Z',
    client:          { id: 'c-uuid-1', name: 'الفيصلية', company_name: 'شركة الفيصلية القابضة', type: 'company' },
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
    contract,
    clients: [
        { id: 'c-uuid-1', name: 'الفيصلية', company_name: 'شركة الفيصلية القابضة', type: 'company' },
    ],
    stageOptions: [
        { value: 'draft',    name: 'مسوّدة' },
        { value: 'signed',   name: 'موقّع' },
        { value: 'archived', name: 'مؤرشف' },
    ],
    users: [{ id: 'u-uuid-2', name: 'فيصل المحامي' }],
    maxKb: 20480,
    file: null,
    hasRenewalObligation: false,
}

function save() {
    render(<AdvisoryContractEdit {...defaultProps} />)

    const button = screen.getAllByRole('button')
        .find((b) => b.textContent?.includes('حفظ التعديلات'))

    expect(button).toBeDefined()
    fireEvent.click(button as HTMLElement)
}

describe('Advisory/Contracts/Edit', () => {
    beforeEach(() => {
        post.mockClear()
        transform.mockClear()
    })

    it('renders the contract it is editing', () => {
        render(<AdvisoryContractEdit {...defaultProps} />)

        expect(screen.getAllByText(/AC-014/).length).toBeGreaterThanOrEqual(1)
    })

    /**
     * ⭐ The regression this file exists for.
     *
     * `router.post()` composes its visit as `{ ...options, method: 'post' }` —
     * the literal comes AFTER the spread, so a `method: 'put'` handed in as an
     * OPTION is silently overwritten. The request then arrives as a real POST on
     * a URI that only answers PUT|PATCH, and every save on this screen died as a
     * 405 before reaching the controller. The spoof has to travel in the body.
     */
    it('submits to the update route with the method spoofed in the payload', () => {
        save()

        expect(post).toHaveBeenCalledTimes(1)

        const [url, options] = post.mock.calls[0] as [string, Record<string, unknown>]

        expect(url).toBe('/advisory/contracts/ac-uuid-1')
        expect(options.forceFormData).toBe(true)
        // The bug, stated as an assertion: a `method` option is inert here.
        expect(options).not.toHaveProperty('method')

        expect(transform).toHaveBeenCalledTimes(1)

        const shape = (transform.mock.calls[0][0] as (d: typeof formData) => Record<string, unknown>)(formData)

        expect(shape._method).toBe('put')
        // …and the rest of the payload rides along untouched.
        expect(shape.title).toBe('عقد توريد أجهزة مكتبية')
        expect(shape.stage).toBe('archived')
    })

    /**
     * ⭐ The regression: the form used to seed `stage` with «مسوّدة» whenever the
     * contract sat on a computed stage, so editing only the title of a contract
     * under review posted `draft` and erased the derived stage. The form now
     * keeps the stored stage, which the server reads as "unchanged".
     */
    it('keeps a computed stage in the payload instead of substituting draft', async () => {
        const { useForm } = await import('@inertiajs/react')
        vi.mocked(useForm).mockClear()

        render(
            <AdvisoryContractEdit
                {...defaultProps}
                contract={{ ...contract, stage: 'under_review' }}
                stageOptions={[]}
            />,
        )

        const calls  = vi.mocked(useForm).mock.calls as unknown as unknown[][]
        const seeded = calls[0]?.[0] as Record<string, unknown>
        expect(seeded.stage).toBe('under_review')
    })

    it('shows an under-review stage read-only, with no stage to pick', () => {
        render(
            <AdvisoryContractEdit
                {...defaultProps}
                contract={{ ...contract, stage: 'under_review' }}
                stageOptions={[]}
            />,
        )

        const stage = screen.getByLabelText(/المرحلة/) as HTMLInputElement

        expect(stage.tagName).toBe('INPUT')
        expect(stage.readOnly).toBe(true)
        expect(stage.value).toBe('قيد المراجعة')
        // The notice says what really happens on save — nothing to the stage.
        expect(screen.getByText(/حفظ التعديلات يُبقيها كما هي/)).toBeDefined()
    })

    it('offers "unchanged" first, then only the moves allowed from a reviewed contract', () => {
        render(
            <AdvisoryContractEdit
                {...defaultProps}
                contract={{ ...contract, stage: 'reviewed' }}
                stageOptions={[
                    { value: 'signed',   name: 'موقّع' },
                    { value: 'archived', name: 'مؤرشف' },
                ]}
            />,
        )

        const stage = screen.getByLabelText(/المرحلة/) as HTMLSelectElement
        const offered = Array.from(stage.options).map((o) => o.value)

        expect(offered).toEqual(['reviewed', 'signed', 'archived'])
    })

    it('locks the company select when editing', () => {
        render(<AdvisoryContractEdit {...defaultProps} />)

        const client = screen.getByLabelText(/الشركة/) as HTMLSelectElement
        expect(client.disabled).toBe(true)
    })
})
