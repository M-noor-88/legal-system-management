import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import ContractShow from '@/Pages/Portal/Contracts/Show'

const { approveMock, rejectMock } = vi.hoisted(() => ({ approveMock: vi.fn(), rejectMock: vi.fn() }))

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
      url: '/portal/contracts/fc-1',
    })),
    router: { visit: vi.fn(), post: approveMock },
    useForm: vi.fn(() => ({
      data: { rejection_reason: '' },
      setData: vi.fn(),
      post: rejectMock,
      reset: vi.fn(),
      clearErrors: vi.fn(),
      processing: false,
      errors: {},
    })),
  }
})

const installment = (n: number) => ({
  id: `i${n}`, contract_id: 'fc-1', installment_number: n,
  amount_before_tax: '25000.00', tax_amount: '3750.00', total_amount: '28750.00',
  due_condition: `الدفعة ${n}`, due_date: null, status: 'pending' as const,
})

const pending = {
  id: 'fc-1', contract_number: 'FC-001', client_id: 'c1', case_id: null,
  type: 'fixed' as const, amount: '75000.00', tax_inclusive: false, installments_count: 3,
  status: 'pending_approval' as const, terms: null, client_approved_at: null, rejection_reason: null,
  created_at: '2026-06-17', installments: [installment(1), installment(2), installment(3)],
}

describe('Portal/Contracts/Show', () => {
  it('renders the contract number', () => {
    render(<ContractShow contract={pending} />)
    expect(screen.getAllByText(/FC-001/).length).toBeGreaterThan(0)
  })

  it('approve button calls the approve endpoint (Gap #1)', () => {
    render(<ContractShow contract={pending} />)
    fireEvent.click(screen.getByRole('button', { name: (n) => n.includes('اعتماد العقد') }))
    expect(approveMock).toHaveBeenCalledWith('/portal/contracts/fc-1/approve', {}, expect.objectContaining({ preserveScroll: true }))
  })

  it('reject button reveals the reason textarea', () => {
    render(<ContractShow contract={pending} />)
    expect(screen.queryByPlaceholderText(/اذكر سبب رفضك/)).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: (n) => n.includes('رفض العقد') }))
    expect(screen.getByPlaceholderText(/اذكر سبب رفضك/)).toBeInTheDocument()
  })

  it('rejection cannot be submitted without a reason (Gap #4)', () => {
    render(<ContractShow contract={pending} />)
    fireEvent.click(screen.getByRole('button', { name: (n) => n.includes('رفض العقد') }))
    const submit = screen.getByRole('button', { name: (n) => n.includes('تأكيد الرفض') })
    expect(submit).toBeDisabled()
  })

  it('hides approval actions for an already-active contract', () => {
    render(<ContractShow contract={{ ...pending, status: 'active', client_approved_at: '2026-06-18' }} />)
    expect(screen.queryByRole('button', { name: (n) => n.includes('اعتماد العقد') })).not.toBeInTheDocument()
  })
})
