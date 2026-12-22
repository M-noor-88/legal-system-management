import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import NotificationsSettings from '@/Pages/Settings/Notifications'

const { putMock } = vi.hoisted(() => ({ putMock: vi.fn() }))

vi.mock('@inertiajs/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@inertiajs/react')>()
  return {
    ...actual,
    Head: () => null,
    useForm: vi.fn(() => ({
      data: {
        email_enabled: true, whatsapp_enabled: false, sms_enabled: false,
      },
      setData: vi.fn(),
      put: putMock,
      processing: false,
      errors: {},
    })),
    usePage: vi.fn(() => ({
      props: {
        auth: { user: { id: '1', name: 'مدير', role: 'office_manager', is_active: true } },
        flash: {},
      },
      url: '/settings/notifications',
    })),
    router: { visit: vi.fn() },
  }
})

const defaultProps = {
  auth: { user: {
    id: '1', name: 'مدير', email: 'a@b.sa', role: 'office_manager' as const, is_active: true,
    avatar_path: null, must_change_password: false, last_login_at: null,
    created_at: '2026-06-17', updated_at: '2026-06-17',
  } },
  flash: {},
  preferences: {
    id: 'np-1', user_id: '1', email_enabled: true, whatsapp_enabled: false, sms_enabled: false,
  },
}

describe('Settings/Notifications', () => {
  it('renders the page heading', () => {
    render(<NotificationsSettings {...defaultProps} />)
    expect(screen.getByRole('heading', { level: 1, name: 'إعدادات الإشعارات' })).toBeInTheDocument()
  })

  it('renders exactly the three channel toggles (email, WhatsApp, SMS)', () => {
    render(<NotificationsSettings {...defaultProps} />)
    // Only delivery channels remain; the reminder-schedule section was removed.
    expect(screen.getAllByRole('switch')).toHaveLength(3)
    // Assert the actual toggle controls by their accessible name (the words
    // "واتساب"/"البريد" also appear in the read-only notifications reference legend).
    expect(screen.getByRole('switch', { name: 'البريد الإلكتروني' })).toBeInTheDocument()
    expect(screen.getByRole('switch', { name: 'واتساب' })).toBeInTheDocument()
    expect(screen.getByRole('switch', { name: 'رسائل SMS' })).toBeInTheDocument()
  })

  it('channel toggles are interactive (not disabled)', () => {
    render(<NotificationsSettings {...defaultProps} />)
    const switches = screen.getAllByRole('switch') as HTMLButtonElement[]
    expect(switches.every((s) => !s.disabled)).toBe(true)
  })

  it('without a phone, WhatsApp and SMS are disabled and point to «حسابي» (D-29)', () => {
    render(<NotificationsSettings {...defaultProps} hasPhone={false} />)
    expect(screen.getByRole('switch', { name: 'البريد الإلكتروني' })).not.toBeDisabled()
    expect(screen.getByRole('switch', { name: 'واتساب' })).toBeDisabled()
    expect(screen.getByRole('switch', { name: 'رسائل SMS' })).toBeDisabled()
    const links = screen.getAllByRole('link', { name: /أضفه من «حسابي»/ })
    expect(links).toHaveLength(2)
    expect(links[0]).toHaveAttribute('href', '/account')
  })

  it('no longer renders the reminder-schedule dropdowns', () => {
    render(<NotificationsSettings {...defaultProps} />)
    expect(screen.queryByLabelText('تذكير الجلسات')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('تذكير المهام')).not.toBeInTheDocument()
  })

  it('submitting the form calls the notifications endpoint', () => {
    const { container } = render(<NotificationsSettings {...defaultProps} />)
    const form = container.querySelector('form')!
    fireEvent.submit(form)
    expect(putMock).toHaveBeenCalledWith('/settings/notifications')
  })
})
