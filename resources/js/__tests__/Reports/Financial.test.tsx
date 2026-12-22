import { render, screen } from '@testing-library/react'
import { describe, it, expect } from 'vitest'
import FinancialReport from '@/Pages/Reports/Financial'

const report = {
  totals: { invoiced: 50000, collected: 30000, outstanding: 20000, invoiceCount: 2, receiptCount: 1 },
  byMonth: [{ month: '2026-06', label: 'يونيو', invoiced: 50000, collected: 30000 }],
  byPaymentMethod: [{ method: 'bank_transfer', label: 'تحويل بنكي', total: 30000, count: 1 }],
  byStatus: [{ status: 'paid', label: 'مدفوعة', count: 1, total: 28750 }],
}

const filters = { from: '2026-01-01', to: '2026-06-30' }

describe('Reports/Financial', () => {
  it('renders the headline totals', () => {
    render(<FinancialReport report={report} filters={filters} />)
    expect(screen.getByText('إجمالي الفواتير')).toBeInTheDocument()
    expect(screen.getByText('إجمالي التحصيل')).toBeInTheDocument()
    expect(screen.getByText('مبالغ مستحقة')).toBeInTheDocument()
  })

  it('exposes a CSV export link carrying the date range', () => {
    render(<FinancialReport report={report} filters={filters} />)
    const link = screen.getByRole('link', { name: (n) => n.includes('تصدير CSV') })
    expect(link).toHaveAttribute('href', expect.stringContaining('export=csv'))
    expect(link.getAttribute('href')).toContain('from=2026-01-01')
  })

  it('renders the date-range filter controls', () => {
    render(<FinancialReport report={report} filters={filters} />)
    expect(screen.getByRole('button', { name: (n) => n.includes('تطبيق الفلتر') })).toBeInTheDocument()
  })
})
