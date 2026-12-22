import { render, screen } from '@testing-library/react'
import { describe, it, expect } from 'vitest'
import ClientEdit from '@/Pages/Clients/Edit'

const client = {
  id: 'cl1', type: 'company', name: 'نورة المسؤولة',
  national_id: null, company_name: 'مؤسسة النور التجارية',
  commercial_reg: '1010101010', tax_number: '300000000000003',
  authorized_person: 'نورة العتيبي', phone: '0512345678',
  email: 'noor@test.sa', city: 'riyadh', status: 'active',
  portal_active: false, notes: 'ملاحظة',
  created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z',
}

const baseProps = {
  auth: { user: null },
  flash: {},
  client,
  cities: [{ value: 'riyadh', name: 'الرياض' }, { value: 'jeddah', name: 'جدة' }],
} as unknown as React.ComponentProps<typeof ClientEdit>

describe('Clients/Edit — the same form, titled for editing', () => {
  it('renders the edit heading pre-filled with the client data', () => {
    render(<ClientEdit {...baseProps} />)
    expect(screen.getByRole('heading', { level: 1, name: 'تعديل بيانات العميل' })).toBeInTheDocument()
    expect(screen.getByText('تحديث بيانات «مؤسسة النور التجارية»')).toBeInTheDocument()
    expect(screen.getByDisplayValue('مؤسسة النور التجارية')).toBeInTheDocument()
    expect(screen.getByDisplayValue('300000000000003')).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /شركة أو منشأة/ })).toHaveAttribute('aria-checked', 'true')
  })

  it('saves edits, never offers «حفظ وفتح قضية», and cancels back to the file', () => {
    render(<ClientEdit {...baseProps} />)
    expect(screen.getByRole('button', { name: (n) => n.includes('حفظ التعديلات') })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /حفظ وفتح قضية له/ })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'إلغاء' })).toHaveAttribute('href', '/clients/cl1')
  })

  it('makes the portal password optional when editing', () => {
    render(<ClientEdit {...baseProps} client={{ ...client, portal_active: true } as typeof baseProps.client} />)
    expect(screen.getByLabelText(/كلمة مرور جديدة/)).toBeInTheDocument()
    expect(screen.getByText('اتركها فارغة للإبقاء على كلمة المرور الحالية.')).toBeInTheDocument()
  })
})
