import { render, screen } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import InvoiceCreate from '@/Pages/Finance/Invoices/Create'
import { computeInvoiceTotals } from '@/lib/invoices'

vi.mock('@inertiajs/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@inertiajs/react')>()
  return {
    ...actual,
    Head: () => null,
    useForm: vi.fn(() => ({
      data: {
        client_id: 'cl-1', contract_id: '', installment_id: '',
        issued_at: '2026-06-18', due_at: '2026-06-25',
        items: [{ description: 'أتعاب محاماة — الدفعة الأولى', quantity: '1', unit_price: '25000' }],
        notes: '',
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
      },
      url: '/finance/invoices/create',
    })),
    router: { visit: vi.fn(), reload: vi.fn() },
  }
})

const defaultProps = {
  auth: { user: {
    id: '1', name: 'ريم', email: 'r@b.sa', role: 'accountant' as const, is_active: true,
    avatar_path: null, must_change_password: false, last_login_at: null,
    created_at: '2026-06-17', updated_at: '2026-06-17',
  } },
  flash: {},
  // Bounded form: the selected client only (the picker searches /options/clients).
  client: { id: 'cl-1', name: 'عبدالله القحطاني', type: 'individual' },
  contracts: [
    {
      id: 'fc-1', contract_number: 'FC-001', client_id: 'cl-1',
      installments: [
        { id: 'inst-1', installment_number: 1, due_condition: 'الدفعة الأولى', total_amount: '28750.00', amount_before_tax: '25000.00', status: 'pending' },
      ],
    },
  ],
  prefill: {},
}

describe('Finance/Invoices/Create', () => {
  it('renders the page heading', () => {
    render(<InvoiceCreate {...defaultProps} />)
    expect(screen.getByText('إصدار فاتورة ضريبية')).toBeInTheDocument()
  })

  it('renders the line item description input', () => {
    render(<InvoiceCreate {...defaultProps} />)
    expect(screen.getByLabelText('وصف البند 1')).toBeInTheDocument()
  })

  it('shows the live VAT and grand total computed from the items', () => {
    render(<InvoiceCreate {...defaultProps} />)
    // 25,000 subtotal + 3,750 VAT (15%) = 28,750 total
    expect(screen.getAllByText('25,000.00').length).toBeGreaterThanOrEqual(1) // subtotal + line total
    expect(screen.getByText('3,750.00')).toBeInTheDocument()
    expect(screen.getByText('28,750.00')).toBeInTheDocument()
  })

  it('shows the picked client instead of shipping every client in a select', () => {
    render(<InvoiceCreate {...defaultProps} />)
    expect(screen.getByTestId('picked-client')).toHaveTextContent('عبدالله القحطاني')
    expect(screen.getByRole('option', { name: 'FC-001' })).toBeInTheDocument()
  })

  it('renders the submit button', () => {
    render(<InvoiceCreate {...defaultProps} />)
    expect(screen.getByRole('button', { name: (n) => n.includes('حفظ وإصدار الفاتورة') })).toBeInTheDocument()
  })
})

describe('computeInvoiceTotals', () => {
  it('always computes VAT as 15% of the subtotal', () => {
    const t = computeInvoiceTotals([{ description: 'x', quantity: '1', unit_price: '1000' }])
    expect(t.subtotal).toBe(1000)
    expect(t.tax).toBe(150)
    expect(t.total).toBe(1150)
  })

  it('recalculates when an item row is added', () => {
    const one = computeInvoiceTotals([{ description: 'a', quantity: '1', unit_price: '25000' }])
    const two = computeInvoiceTotals([
      { description: 'a', quantity: '1', unit_price: '25000' },
      { description: 'b', quantity: '2', unit_price: '500' },
    ])
    expect(one.total).toBe(28750)
    expect(two.subtotal).toBe(26000)   // 25000 + 2*500
    expect(two.tax).toBe(3900)         // 15%
    expect(two.total).toBe(29900)
  })

  it('recalculates when an item row is removed', () => {
    const removed = computeInvoiceTotals([{ description: 'a', quantity: '1', unit_price: '25000' }])
    expect(removed.subtotal).toBe(25000)
    expect(removed.total).toBe(28750)
  })

  it('treats empty/invalid prices as zero', () => {
    const t = computeInvoiceTotals([{ description: '', quantity: '1', unit_price: '' }])
    expect(t.subtotal).toBe(0)
    expect(t.tax).toBe(0)
    expect(t.total).toBe(0)
  })
})
