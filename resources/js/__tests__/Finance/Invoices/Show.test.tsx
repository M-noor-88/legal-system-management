import { render, screen } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import InvoiceShow from '@/Pages/Finance/Invoices/Show'

vi.mock('@inertiajs/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@inertiajs/react')>()
  return {
    ...actual,
    Head: () => null,
    useForm: vi.fn(() => ({
      data: { invoice_id: 'inv-1', amount_collected: '18750', payment_method: 'bank_transfer', paid_at: '2026-06-20', reference_number: '', notes: '' },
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
      url: '/finance/invoices/inv-1',
    })),
    router: { visit: vi.fn(), delete: vi.fn() },
  }
})

const invoice = {
  id: 'inv-1', invoice_number: 'INV-2026-01', client_id: 'cl-1', contract_id: null, installment_id: null,
  issued_at: '2026-06-18', due_at: '2026-06-25',
  subtotal: '25000.00', tax_amount: '3750.00', total: '28750.00',
  status: 'partially_paid' as const, notes: null, deleted_at: null, created_at: '2026-06-18',
  client: {
    id: 'cl-1', type: 'individual' as const, name: 'عبدالله القحطاني', national_id: null,
    company_name: null, commercial_reg: null, tax_number: null, authorized_person: null,
    phone: '0554123789', email: 'a@b.sa', city: 'riyadh', status: 'active' as const,
    portal_active: true, email_enabled: true, whatsapp_enabled: false, sms_enabled: false,
    notes: null, created_at: '2026-06-18', updated_at: '2026-06-18',
  },
  items: [
    { id: 1, invoice_id: 'inv-1', description: 'أتعاب محاماة — الدفعة الأولى', quantity: '1.00', unit_price: '25000.00', total: '25000.00', sort_order: 1 },
  ],
  receipts: [
    { id: 'rec-1', receipt_number: 'REC-2026-01', invoice_id: 'inv-1', client_id: 'cl-1', created_by: '1',
      amount_collected: '10000.00', payment_method: 'bank_transfer' as const, paid_at: '2026-06-20',
      reference_number: 'SA20261234567890', notes: null, created_at: '2026-06-20',
      recorder: { id: '1', name: 'ريم الغامدي' } },
  ],
}

const baseProps = {
  auth: { user: {
    id: '1', name: 'ريم', email: 'r@b.sa', role: 'accountant' as const, is_active: true,
    avatar_path: null, must_change_password: false, last_login_at: null,
    created_at: '2026-06-17', updated_at: '2026-06-17',
  } },
  flash: {},
  invoice,
  paymentMethods: [
    { value: 'bank_transfer', name: 'تحويل بنكي' },
    { value: 'mada', name: 'شبكة مدى' },
    { value: 'cash', name: 'نقداً' },
    { value: 'check', name: 'شيك بنكي' },
  ],
  proofs: [],
}

describe('Finance/Invoices/Show', () => {
  it('renders the invoice number heading', () => {
    render(<InvoiceShow {...baseProps} can={{ registerReceipt: true, cancel: false }} />)
    expect(screen.getByText('الفاتورة INV-2026-01')).toBeInTheDocument()
  })

  it('always shows the download PDF button', () => {
    render(<InvoiceShow {...baseProps} can={{ registerReceipt: false, cancel: false }} />)
    expect(screen.getByRole('button', { name: (n) => n.includes('تنزيل PDF') })).toBeInTheDocument()
  })

  it('hides the cancel button for a user without cancel permission', () => {
    render(<InvoiceShow {...baseProps} can={{ registerReceipt: true, cancel: false }} />)
    expect(screen.queryByRole('button', { name: (n) => n.includes('إلغاء الفاتورة') })).not.toBeInTheDocument()
  })

  it('shows the register-receipt button when allowed and balance remains', () => {
    render(<InvoiceShow {...baseProps} can={{ registerReceipt: true, cancel: false }} />)
    expect(screen.getByRole('button', { name: (n) => n.includes('تسجيل سند قبض') })).toBeInTheDocument()
  })

  it('renders the recorded receipts', () => {
    render(<InvoiceShow {...baseProps} can={{ registerReceipt: true, cancel: false }} />)
    expect(screen.getByText('REC-2026-01')).toBeInTheDocument()
    expect(screen.getByText('ريم الغامدي')).toBeInTheDocument()
  })
})
