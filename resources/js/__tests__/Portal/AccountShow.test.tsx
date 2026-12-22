import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import PortalAccountShow from '@/Pages/Portal/Account/Show'
import type { SentForm } from '../support/statefulForm'

const sent = vi.hoisted((): SentForm => ({ calls: [] }))

vi.mock('@inertiajs/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@inertiajs/react')>()
  const React = await import('react')
  const { statefulUseForm } = await import('../support/statefulForm')
  return {
    ...actual,
    Head: () => null,
    usePage: vi.fn(() => ({
      props: { auth: { user: null, client: { id: 'c1', name: 'سالم', email: 'salem@co.sa' } }, flash: {}, features: {}, unreadCount: 0 },
      url: '/portal/account', component: 'Portal/Account/Show',
    })),
    router: { visit: vi.fn(), get: vi.fn(), post: vi.fn(), on: vi.fn(() => vi.fn()) },
    useForm: statefulUseForm(React, sent),
  }
})

const company = { name: 'سالم العتيبي', company_name: 'شركة النخبة', email: 'salem@co.sa', phone: '0501234567' }

beforeEach(() => { sent.calls = [] })

describe('Portal/Account/Show — «حسابي» in the portal', () => {
  it('shows the office’s file on the client as text, never as fields', () => {
    render(<PortalAccountShow account={company} mustChangePassword={false} />)

    expect(screen.getByText('شركة النخبة')).toBeInTheDocument()
    // For a company, `name` is the person the office deals with there.
    expect(screen.getByText('اسم المسؤول لدى الشركة')).toBeInTheDocument()
    expect(screen.getByText('salem@co.sa')).toBeInTheDocument()
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
  })

  it('changes only the password, on the portal’s own endpoint', () => {
    render(<PortalAccountShow account={company} mustChangePassword={false} />)

    fireEvent.change(screen.getByLabelText(/كلمة المرور الحالية/), { target: { value: 'Old-Pass-12' } })
    fireEvent.change(screen.getByLabelText(/^كلمة المرور الجديدة/), { target: { value: 'New-Pass-345' } })
    fireEvent.change(screen.getByLabelText(/تأكيد كلمة المرور الجديدة/), { target: { value: 'New-Pass-345' } })
    fireEvent.click(screen.getByRole('button', { name: /تغيير كلمة المرور/ }))

    expect(sent.calls).toHaveLength(1)
    expect(sent.calls[0]).toMatchObject({ method: 'put', url: '/portal/account/password' })
  })

  it('explains a forced change', () => {
    render(<PortalAccountShow account={{ ...company, company_name: null }} mustChangePassword />)

    expect(screen.getByRole('alert')).toHaveTextContent('عُيّنت كلمة مرورك الحالية من قِبل غيرك')
    expect(screen.getByText('الاسم')).toBeInTheDocument()
  })
})
