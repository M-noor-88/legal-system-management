import { render, screen } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import ContractShow from '@/Pages/Finance/Contracts/Show'

vi.mock('@inertiajs/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@inertiajs/react')>()
  return {
    ...actual,
    Head: () => null,
    usePage: vi.fn(() => ({
      props: {
        auth: { user: { id: '1', name: 'مدير', role: 'office_manager', is_active: true } },
        flash: {},
      },
      url: '/finance/contracts/fc-1',
    })),
    router: { visit: vi.fn(), post: vi.fn(), patch: vi.fn() },
  }
})

const installment = (n: number) => ({
  id:                 `inst-${n}`,
  contract_id:        'fc-1',
  installment_number: n,
  amount_before_tax:  '25000.00',
  tax_amount:         '3750.00',
  total_amount:       '28750.00',
  due_condition:      `الدفعة رقم ${n}`,
  due_date:           null,
  status:             'pending' as const,
})

const contract = {
  id: 'fc-1', contract_number: 'FC-001', client_id: 'cl-1', case_id: null,
  type: 'fixed' as const, amount: '75000.00', tax_inclusive: false, installments_count: 3,
  status: 'pending_approval' as const, terms: null, client_approved_at: null as string | null, rejection_reason: null,
  created_at: '2026-06-17',
  client: {
    id: 'cl-1', type: 'individual' as const, name: 'عبدالله القحطاني', national_id: null,
    company_name: null, commercial_reg: null, tax_number: null, authorized_person: null,
    phone: '0554123789', email: 'a@b.sa', city: 'riyadh', status: 'active' as const,
    portal_active: true, email_enabled: true, whatsapp_enabled: false, sms_enabled: false,
    notes: null, created_at: '2026-06-17', updated_at: '2026-06-17',
  },
  installments: [installment(1), installment(2), installment(3)],
}

const baseProps = {
  auth: { user: {
    id: '1', name: 'مدير', email: 'a@b.sa', role: 'office_manager' as const, is_active: true,
    avatar_path: null, must_change_password: false, last_login_at: null,
    created_at: '2026-06-17', updated_at: '2026-06-17',
  } },
  flash: {},
  contract,
}

describe('Finance/Contracts/Show', () => {
  it('renders the contract number heading', () => {
    render(<ContractShow {...baseProps} can={{ update: true, approve: true, reject: true, cancel: true }} />)
    expect(screen.getByText('عقد الأتعاب FC-001')).toBeInTheDocument()
  })

  it('renders the installment schedule rows', () => {
    render(<ContractShow {...baseProps} can={{ update: true, approve: true, reject: true, cancel: true }} />)
    // 3 installment totals in the schedule body
    expect(screen.getAllByText('28,750.00').length).toBeGreaterThanOrEqual(3)
  })

  it('shows approve and reject buttons for office_manager on a pending contract', () => {
    render(<ContractShow {...baseProps} can={{ update: true, approve: true, reject: true, cancel: true }} />)
    expect(screen.getByRole('button', { name: (n) => n.includes('اعتماد العقد') })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: (n) => n.includes('رفض') })).toBeInTheDocument()
  })

  it('hides approve and reject buttons when the user lacks permission', () => {
    render(<ContractShow {...baseProps} can={{ update: false, approve: false, reject: false, cancel: false }} />)
    expect(screen.queryByRole('button', { name: (n) => n.includes('اعتماد العقد') })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: (n) => n.includes('رفض') })).not.toBeInTheDocument()
  })

  it('hides approve button once the contract is active', () => {
    const activeContract = { ...contract, status: 'active' as const }
    render(<ContractShow {...baseProps} contract={activeContract} can={{ update: true, approve: true, reject: true, cancel: true }} />)
    expect(screen.queryByRole('button', { name: (n) => n.includes('اعتماد العقد') })).not.toBeInTheDocument()
    // cancel remains available on an active contract
    expect(screen.getByRole('button', { name: (n) => n.includes('إلغاء العقد') })).toBeInTheDocument()
  })

  it('tells an office approval apart from the client’s own portal approval', () => {
    const byOffice = { ...contract, status: 'active' as const, approved_via: 'office' as const,
      approved_at: '2026-06-18', approver: { id: 'u-9', name: 'ريم' } }
    const { unmount } = render(<ContractShow {...baseProps} contract={byOffice} can={{ update: false, approve: false, reject: false, cancel: false }} />)
    expect(screen.getByText('اعتُمد من المكتب بواسطة ريم')).toBeInTheDocument()
    expect(screen.queryByText('اعتمده العميل عبر البوابة')).not.toBeInTheDocument()
    unmount()

    const byClient = { ...contract, status: 'active' as const, approved_via: 'portal' as const, client_approved_at: '2026-06-18' }
    render(<ContractShow {...baseProps} contract={byClient} can={{ update: false, approve: false, reject: false, cancel: false }} />)
    expect(screen.getByText('اعتمده العميل عبر البوابة')).toBeInTheDocument()
  })

  it('marks an unpaid installment past its due date as late on an active contract', () => {
    const late = { ...contract, status: 'active' as const,
      installments: [{ ...installment(1), due_date: '2020-01-01' }, installment(2), installment(3)] }
    render(<ContractShow {...baseProps} contract={late} can={{ update: false, approve: false, reject: false, cancel: false }} />)
    expect(screen.getAllByText('متأخرة')).toHaveLength(1)
  })
})
