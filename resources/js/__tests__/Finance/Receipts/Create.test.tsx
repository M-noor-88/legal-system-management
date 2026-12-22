import { render, screen } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import ReceiptCreate from '@/Pages/Finance/Receipts/Create'

vi.mock('@inertiajs/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@inertiajs/react')>()
  return {
    ...actual,
    Head: () => null,
    useForm: vi.fn(() => ({
      data: { invoice_id: 'inv-1', amount_collected: '28750', payment_method: 'bank_transfer', paid_at: '2026-06-20', reference_number: '', notes: '' },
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
          payment_method: [
            { value: 'bank_transfer', label: 'تحويل بنكي' },
            { value: 'mada', label: 'شبكة مدى' },
            { value: 'cash', label: 'نقداً' },
            { value: 'check', label: 'شيك بنكي' },
          ],
        },
      },
      url: '/finance/receipts/create',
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
  invoices: [
    { id: 'inv-1', invoice_number: 'INV-2026-01', client_id: 'cl-1', client_name: 'عبدالله القحطاني', total: '28750.00', remaining: 28750 },
  ],
  paymentMethods: [
    { value: 'bank_transfer', name: 'تحويل بنكي' },
    { value: 'mada', name: 'شبكة مدى' },
    { value: 'cash', name: 'نقداً' },
    { value: 'check', name: 'شيك بنكي' },
  ],
}

describe('Finance/Receipts/Create', () => {
  it('renders the page heading', () => {
    render(<ReceiptCreate {...defaultProps} />)
    expect(screen.getByText('تسجيل سند قبض')).toBeInTheDocument()
  })

  it('shows the remaining balance for the selected invoice', () => {
    render(<ReceiptCreate {...defaultProps} />)
    // remaining appears in the highlight box and the amount helper
    expect(screen.getAllByText(/28,750\.00/).length).toBeGreaterThanOrEqual(1)
  })

  it('caps the amount input at the remaining balance', () => {
    render(<ReceiptCreate {...defaultProps} />)
    const amount = screen.getByRole('spinbutton')
    expect(amount).toHaveAttribute('max', '28750')
  })

  it('renders all four payment method options', () => {
    render(<ReceiptCreate {...defaultProps} />)
    expect(screen.getByRole('option', { name: 'تحويل بنكي' })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'شبكة مدى' })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'نقداً' })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'شيك بنكي' })).toBeInTheDocument()
  })
})
