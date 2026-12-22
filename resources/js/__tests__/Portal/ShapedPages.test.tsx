import { render, screen } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import CaseShow from '@/Pages/Portal/Cases/Show'
import InvoicesIndex from '@/Pages/Portal/Invoices/Index'
import HearingsIndex from '@/Pages/Portal/Hearings/Index'
import type { PortalCaseDetail, PortalHearing } from '@/types/portal'

/**
 * The portal pages render from the server-shaped payloads (PortalShapes) —
 * labels arrive resolved, and the fields the shapes drop (description, notes)
 * are not part of the types at all.
 */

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
      url: '/portal/cases/case-1',
    })),
    router: { visit: vi.fn(), post: vi.fn(), get: vi.fn() },
  }
})

const hearing: PortalHearing = {
  id: 'h1', scheduled_at: '2026-05-01T09:00:00Z', type: 'pleading', type_label: 'مرافعة مخصّصة',
  status: 'completed', status_label: 'منعقدة', result_label: 'تأجيل',
  court: { id: 1, name: 'المحكمة التجارية' }, court_division: '3', legal_case: null,
}

const legalCase: PortalCaseDetail = {
  id: 'case-1', case_number: 'C-0007', subject: 'مطالبة مالية', type: 'commercial', type_label: 'تجارية',
  status: 'closed', status_label: 'مغلقة', outcome_label: 'فوز',
  court: { id: 1, name: 'المحكمة التجارية' }, court_division: '3', lawyer_name: 'أ. سالم',
  najiz_case_number: '4471', filed_at: '2026-01-10', closed_at: '2026-06-01',
  hearings: [hearing], documents: [],
}

describe('Portal shaped pages', () => {
  it('case page prints the lookup labels, the outcome and the hearing result', () => {
    render(<CaseShow case={legalCase} />)
    expect(screen.getByText('تجارية')).toBeInTheDocument()
    expect(screen.getByText('فوز')).toBeInTheDocument()
    expect(screen.getByText('أ. سالم')).toBeInTheDocument()
    expect(screen.getByText('مرافعة مخصّصة')).toBeInTheDocument()
    expect(screen.getByText('تأجيل')).toBeInTheDocument()
  })

  it('hearings page lists a cancelled sitting as cancelled', () => {
    render(<HearingsIndex hearings={[{ ...hearing, status: 'cancelled', status_label: 'ملغاة', result_label: null }]} />)
    expect(screen.getByText('ملغاة')).toBeInTheDocument()
  })

  it('invoices page reads the paginator and the server-side outstanding total', () => {
    render(<InvoicesIndex
      outstanding={1500}
      invoices={{
        data: [{ id: 'i1', invoice_number: 'INV-2026-0001', issued_at: '2026-05-01', due_at: '2026-05-15',
          total: '1500.00', paid_total: null, status: 'sent' }],
        current_page: 1, last_page: 3, per_page: 20, total: 41, from: 1, to: 20,
        prev_page_url: null, next_page_url: '/portal/invoices?page=2',
      }}
    />)
    expect(screen.getByText('INV-2026-0001')).toBeInTheDocument()
    expect(screen.getByText('41 فاتورة')).toBeInTheDocument()
  })
})
