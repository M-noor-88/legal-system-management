import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import AccountShow from '@/Pages/Account/Show'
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
      props: { auth: { user: { id: '1', name: 'هند', role: 'x', is_active: true, permissions: {} } }, flash: {} },
      url: '/account', component: 'Account/Show',
    })),
    router: { visit: vi.fn(), get: vi.fn(), post: vi.fn(), on: vi.fn(() => vi.fn()) },
    useForm: statefulUseForm(React, sent),
  }
})

const account = {
  name: 'هند بنت محمد', email: 'hind@office.sa', phone: null, role_label: 'استقبال', last_login_at: null,
}
const props = (mustChangePassword = false) =>
  ({ auth: { user: null }, flash: {}, account, mustChangePassword }) as unknown as React.ComponentProps<typeof AccountShow>

beforeEach(() => { sent.calls = [] })

describe('Account/Show — «حسابي»', () => {
  it('edits name and phone, and only shows the e-mail and the role', () => {
    render(<AccountShow {...props()} />)

    expect(screen.getByRole('heading', { level: 1, name: 'حسابي' })).toBeInTheDocument()
    expect(screen.getByLabelText(/الاسم/)).toHaveValue('هند بنت محمد')
    expect(screen.getByLabelText(/رقم الجوال/)).toHaveValue('')
    // The office's fields are text, not inputs.
    expect(screen.queryByRole('textbox', { name: /البريد الإلكتروني/ })).not.toBeInTheDocument()
    expect(screen.getByText('hind@office.sa')).toBeInTheDocument()
    expect(screen.getByText('استقبال')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('saves the profile only once something changed', () => {
    render(<AccountShow {...props()} />)
    const save = screen.getByRole('button', { name: /حفظ البيانات/ })
    expect(save).toBeDisabled()

    fireEvent.change(screen.getByLabelText(/رقم الجوال/), { target: { value: '0501234567' } })
    expect(save).not.toBeDisabled()
    fireEvent.click(save)

    expect(sent.calls).toHaveLength(1)
    expect(sent.calls[0]).toMatchObject({ method: 'put', url: '/account', payload: { name: 'هند بنت محمد', phone: '0501234567' } })
  })

  it('changes the password against the current one', () => {
    render(<AccountShow {...props()} />)

    fireEvent.change(screen.getByLabelText(/كلمة المرور الحالية/), { target: { value: 'Old-Pass-12' } })
    fireEvent.change(screen.getByLabelText(/^كلمة المرور الجديدة/), { target: { value: 'New-Pass-345' } })
    fireEvent.change(screen.getByLabelText(/تأكيد كلمة المرور الجديدة/), { target: { value: 'New-Pass-345' } })
    fireEvent.click(screen.getByRole('button', { name: /تغيير كلمة المرور/ }))

    expect(sent.calls[0]).toMatchObject({
      method: 'put',
      url: '/account/password',
      payload: { current_password: 'Old-Pass-12', password: 'New-Pass-345', password_confirmation: 'New-Pass-345' },
    })
  })

  it('states the policy under the new password', () => {
    render(<AccountShow {...props()} />)
    expect(screen.getByLabelText(/^كلمة المرور الجديدة/)).toHaveAccessibleDescription('10 أحرف على الأقل، فيها حروف وأرقام.')
  })

  it('when the password was set by someone else, says so and puts the password first', () => {
    render(<AccountShow {...props(true)} />)

    expect(screen.getByRole('alert')).toHaveTextContent('اختر كلمة مرور جديدة للمتابعة')
    const sections = screen.getAllByRole('region')
    expect(within(sections[0]).getByRole('heading', { name: /كلمة المرور/ })).toBeInTheDocument()
  })
})
