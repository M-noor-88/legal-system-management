import { render, screen } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import InvoiceShow from '@/Pages/Portal/Invoices/Show'

vi.mock('@inertiajs/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@inertiajs/react')>()
  return {
    ...actual,
    Head: () => null,
    Link: ({ children, href }: { children: React.ReactNode; href: string }) => <a href={href}>{children}</a>,
    usePage: vi.fn(() => ({
      props: {
        auth: { user: null, client: { id: 'c1', name: 'عميل', email: 'a@b.sa' } },
        flash: {}, notifications: [], unreadCount: 0,
      },
      url: '/portal/invoices/inv-1',
    })),
    router: { visit: vi.fn(), post: vi.fn() },
  }
})

const office = {
  office_name: 'مكتب المحاماة', tax_number: '300000000000003',
  bank_name: 'البنك الأهلي', bank_iban: 'SA0380000000608010167519',
}

// The server-shaped payload (PortalShapes) — no client_id, created_by, notes on receipts.
const invoice = {
  id: 'inv-1', invoice_number: 'INV-2026-01',
  issued_at: '2026-06-10', due_at: '2026-06-20', subtotal: '25000.00', tax_amount: '3750.00', total: '28750.00',
  status: 'sent' as const, notes: null, contract: null,
  items: [{ id: 1, description: 'أتعاب', quantity: '1.00', unit_price: '25000.00', total: '25000.00' }],
  receipts: [] as Array<{
    id: string; receipt_number: string; amount_collected: string; paid_at: string | null
    payment_method: string | null; payment_method_label: string | null
  }>,
}

describe('Portal/Invoices/Show', () => {
  it('renders the invoice number', () => {
    render(<InvoiceShow invoice={invoice} office={office} />)
    expect(screen.getAllByText(/INV-2026-01/).length).toBeGreaterThan(0)
  })

  it('shows the bank IBAN and no e-payment button (Gap #2)', () => {
    render(<InvoiceShow invoice={invoice} office={office} />)
    expect(screen.getByText('SA0380000000608010167519')).toBeInTheDocument()
    // There must be NO online-payment button — only bank-transfer instructions.
    const payButton = screen.queryByRole('button', { name: /ادفع|الدفع الإلكتروني|pay/i })
    expect(payButton).toBeNull()
  })

  it('exposes a download-PDF link to the portal pdf route', () => {
    render(<InvoiceShow invoice={invoice} office={office} />)
    const pdf = screen.getByRole('link', { name: (n) => n.includes('PDF') })
    expect(pdf).toHaveAttribute('href', '/portal/invoices/inv-1/pdf')
  })

  it('hides the bank-transfer card once the invoice is fully paid', () => {
    render(<InvoiceShow invoice={{ ...invoice, status: 'paid' }} office={office} />)
    expect(screen.queryByText('SA0380000000608010167519')).not.toBeInTheDocument()
  })

  it('shows the coming-soon e-payment hint and an upload control when unpaid', () => {
    render(<InvoiceShow invoice={invoice} office={office} />)
    expect(screen.getByText('الدفع الإلكتروني المباشر')).toBeInTheDocument()
    expect(screen.getByText('قريباً')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: (n) => n.includes('رفع الإثبات') })).toBeInTheDocument()
  })

  it('hides the upload control once the invoice is fully paid', () => {
    render(<InvoiceShow invoice={{ ...invoice, status: 'paid' }} office={office} />)
    expect(screen.queryByText('رفع إثبات الدفع')).not.toBeInTheDocument()
  })

  it('prints a receipt with the server-resolved payment method label', () => {
    render(<InvoiceShow invoice={{ ...invoice, status: 'partially_paid', receipts: [
      { id: 'r1', receipt_number: 'REC-2026-0001', amount_collected: '1000.00', paid_at: '2026-06-12',
        payment_method: 'bank_transfer', payment_method_label: 'تحويل بنكي' },
    ] }} office={office} />)
    expect(screen.getByText('REC-2026-0001')).toBeInTheDocument()
    expect(screen.getByText(/^تحويل بنكي ·/)).toBeInTheDocument()
  })

  it('lists uploaded proofs with a download link', () => {
    render(<InvoiceShow invoice={invoice} office={office} proofs={[
      { id: 'pp1', original_name: 'receipt.png', file_type: 'png', file_size: 2048, note: null, created_at: '2026-06-11' },
    ]} />)
    const link = screen.getByRole('link', { name: (n) => n.includes('receipt.png') })
    expect(link).toHaveAttribute('href', '/portal/invoices/inv-1/proofs/pp1/download')
  })
})
