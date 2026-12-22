import { render, screen } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import ContractCreate from '@/Pages/Finance/Contracts/Create'

vi.mock('@inertiajs/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@inertiajs/react')>()
  return {
    ...actual,
    Head: () => null,
    useForm: vi.fn(() => ({
      data: {
        client_id: 'cl-1', case_id: '', type: 'fixed',
        amount: '75000', tax_inclusive: false, installments_count: 3, terms: '',
      },
      setData: vi.fn(),
      post: vi.fn(),
      errors: {},
      processing: false,
    })),
    usePage: vi.fn(() => ({
      props: {
        auth: { user: { id: '1', name: 'ريم', role: 'accountant', is_active: true } },
        flash: {},
        lookups: {
          contract_type: [
            { value: 'fixed', label: 'مبلغ مقطوع' },
            { value: 'percentage', label: 'نسبة من المحكوم به' },
            { value: 'hourly', label: 'بالساعة' },
            { value: 'mixed', label: 'مختلط' },
          ],
        },
      },
      url: '/finance/contracts/create',
    })),
    router: { visit: vi.fn() },
  }
})

const defaultProps = {
  auth: { user: {
    id: '1', name: 'ريم', email: 'r@b.sa', role: 'accountant' as const, is_active: true,
    avatar_path: null, must_change_password: false, last_login_at: null,
    created_at: '2026-06-17', updated_at: '2026-06-17',
  } },
  flash: {},
  client: { id: 'cl-1', name: 'عبدالله القحطاني', type: 'individual' },
  cases: [
    { id: 'case-1', case_number: 'C-2452', subject: 'مطالبة مالية', client_id: 'cl-1' },
  ],
  contractTypes: [
    { value: 'fixed',      name: 'مبلغ مقطوع' },
    { value: 'percentage', name: 'نسبة من المحكوم به' },
    { value: 'hourly',     name: 'بالساعة' },
    { value: 'mixed',      name: 'مختلط' },
  ],
}

describe('Finance/Contracts/Create', () => {
  it('renders the page heading', () => {
    render(<ContractCreate {...defaultProps} />)
    expect(screen.getByText('إنشاء عقد أتعاب')).toBeInTheDocument()
  })

  it('renders all four contract type options', () => {
    render(<ContractCreate {...defaultProps} />)
    expect(screen.getByText('مبلغ مقطوع')).toBeInTheDocument()
    expect(screen.getByText('نسبة من المحكوم به')).toBeInTheDocument()
    expect(screen.getByText('بالساعة')).toBeInTheDocument()
    expect(screen.getByText('مختلط')).toBeInTheDocument()
  })

  it('shows the chosen client and only that client’s cases', () => {
    render(<ContractCreate {...defaultProps} />)
    expect(screen.getByText('عبدالله القحطاني')).toBeInTheDocument()
    expect(screen.getByText('C-2452 — مطالبة مالية')).toBeInTheDocument()
  })

  it('offers a server-searched client picker (no client list shipped) when none is chosen', () => {
    render(<ContractCreate {...defaultProps} client={null} />)
    expect(screen.getByPlaceholderText(/ابحث باسم العميل/)).toBeInTheDocument()
    expect(screen.queryByText('C-2452 — مطالبة مالية')).not.toBeInTheDocument()
  })

  it('renders a live preview row per installment', () => {
    render(<ContractCreate {...defaultProps} />)
    expect(screen.getByText('الدفعة 1')).toBeInTheDocument()
    expect(screen.getByText('الدفعة 2')).toBeInTheDocument()
    expect(screen.getByText('الدفعة 3')).toBeInTheDocument()
  })

  it('shows the computed VAT and grand total in the preview', () => {
    render(<ContractCreate {...defaultProps} />)
    // 75,000 net + 11,250 VAT = 86,250 grand total
    expect(screen.getByText('75,000.00')).toBeInTheDocument()
    expect(screen.getByText('11,250.00')).toBeInTheDocument()
    expect(screen.getByText('86,250.00')).toBeInTheDocument()
    // each of the 3 installments totals 28,750.00
    expect(screen.getAllByText('28,750.00')).toHaveLength(3)
  })

  it('renders the submit button', () => {
    render(<ContractCreate {...defaultProps} />)
    const btn = screen.getByRole('button', { name: (name) => name.includes('حفظ العقد') })
    expect(btn).toBeInTheDocument()
  })
})
