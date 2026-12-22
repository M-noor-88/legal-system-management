import { render, screen } from '@testing-library/react'
import { describe, it, expect } from 'vitest'
import SettingsIndex from '@/Pages/Settings/Index'

const settings = {
  id: 1, office_name: 'مكتب المحاماة', tax_number: '300000000000003',
  address: null, phone: null, email: null, logo_path: null, logo_url: null,
  bank_name: null, bank_iban: null, created_at: '2026-06-17', updated_at: '2026-06-17',
}

const baseProps = {
  auth: { user: null },
  flash: {},
  settings,
  canEdit: true,
} as unknown as React.ComponentProps<typeof SettingsIndex>

describe('Settings/Office', () => {
  it('renders the office identity section and tax field', () => {
    render(<SettingsIndex {...baseProps} />)
    expect(screen.getByText('هوية المكتب')).toBeInTheDocument()
    expect(screen.getByText('الرقم الضريبي')).toBeInTheDocument()
  })

  it('renders a logo file input', () => {
    const { container } = render(<SettingsIndex {...baseProps} />)
    const fileInput = container.querySelector('input[type="file"]')
    expect(fileInput).not.toBeNull()
  })

  it('shows the save button when the user can edit', () => {
    render(<SettingsIndex {...baseProps} />)
    expect(screen.getByRole('button', { name: (n) => n.includes('حفظ الإعدادات') })).toBeInTheDocument()
  })
})
