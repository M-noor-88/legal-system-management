import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import UserCreate from '@/Pages/Users/Create'
import UserEdit from '@/Pages/Users/Edit'
import type { SentForm } from '../support/statefulForm'
import type { PageProps } from '@/types/inertia'

const sent = vi.hoisted((): SentForm => ({ calls: [] }))

vi.mock('@inertiajs/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@inertiajs/react')>()
  const React = await import('react')
  const { statefulUseForm } = await import('../support/statefulForm')
  return {
    ...actual,
    Head: () => null,
    usePage: vi.fn(() => ({
      props: { auth: { user: { id: '1', name: 'مشرف', role: 'x', is_active: true, permissions: {} } }, flash: {} },
      url: '/users/create', component: 'Users/Create',
    })),
    router: { visit: vi.fn(), get: vi.fn(), post: vi.fn(), on: vi.fn(() => vi.fn()) },
    useForm: statefulUseForm(React, sent),
  }
})

// Labels as the server sends them — the page never maps a key to a name.
const roles = [{ value: 'r1', name: 'دور أول' }, { value: 'r2', name: 'دور ثانٍ' }]
const base = { auth: { user: null }, flash: {} } as unknown as PageProps
const target = { id: 'u-9', name: 'سارة', email: 'sara@firm.sa', role: 'r1', is_active: true }
const all = { assignRole: true, setPassword: true, toggleActive: true }

beforeEach(() => { sent.calls = [] })

describe('Users/Create', () => {
  it('labels every field and offers only the roles the server sent', () => {
    render(<UserCreate {...base} roles={roles} />)

    expect(screen.getByRole('heading', { level: 1, name: 'مستخدم جديد' })).toBeInTheDocument()
    expect(screen.getByLabelText(/الاسم الكامل/)).toBeInTheDocument()
    expect(screen.getByLabelText(/البريد الإلكتروني/)).toHaveAttribute('dir', 'ltr')
    const select = screen.getByRole('combobox', { name: /الدور/ }) as HTMLSelectElement
    expect(Array.from(select.options).map((o) => o.textContent)).toEqual(['— اختر الدور —', 'دور أول', 'دور ثانٍ'])
    expect(screen.getByLabelText(/^كلمة المرور\*$/)).toHaveAttribute('type', 'password')
    expect(screen.getByLabelText(/تأكيد كلمة المرور/)).toHaveAttribute('type', 'password')
  })

  it('has no «must change password» switch — a password somebody else set is always replaced', () => {
    render(<UserCreate {...base} roles={roles} />)
    expect(screen.getAllByRole('switch')).toHaveLength(1)
    expect(screen.queryByText(/إلزام/)).not.toBeInTheDocument()
  })

  it('posts the account with its confirmation', () => {
    render(<UserCreate {...base} roles={roles} />)

    fireEvent.change(screen.getByLabelText(/الاسم الكامل/), { target: { value: 'سارة' } })
    fireEvent.change(screen.getByLabelText(/البريد الإلكتروني/), { target: { value: 'sara@firm.sa' } })
    fireEvent.change(screen.getByRole('combobox', { name: /الدور/ }), { target: { value: 'r2' } })
    fireEvent.change(screen.getByLabelText(/^كلمة المرور\*$/), { target: { value: 'Strong-Pass-1' } })
    fireEvent.change(screen.getByLabelText(/تأكيد كلمة المرور/), { target: { value: 'Strong-Pass-1' } })
    fireEvent.click(screen.getByRole('button', { name: /إضافة المستخدم/ }))

    expect(sent.calls[0]).toMatchObject({
      method: 'post', url: '/users',
      payload: { name: 'سارة', email: 'sara@firm.sa', role: 'r2', is_active: true, password: 'Strong-Pass-1', password_confirmation: 'Strong-Pass-1' },
    })
  })
})

describe('Users/Edit', () => {
  it('shows only the fields this actor may change on this account', () => {
    render(<UserEdit {...base} user={target} roles={roles} self={false} can={{ assignRole: false, setPassword: false, toggleActive: true }} />)

    expect(screen.queryByRole('combobox', { name: /الدور/ })).not.toBeInTheDocument()
    expect(screen.queryByLabelText(/^كلمة المرور/)).not.toBeInTheDocument()
    expect(screen.getByRole('switch')).toBeInTheDocument()
  })

  it('on one\'s own account keeps name and e-mail only, and points to «حسابي»', () => {
    render(<UserEdit {...base} user={target} roles={roles} self can={{ assignRole: false, setPassword: false, toggleActive: false }} />)

    expect(screen.getByLabelText(/الاسم الكامل/)).toHaveValue('سارة')
    expect(screen.queryByRole('combobox', { name: /الدور/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('switch')).not.toBeInTheDocument()
    expect(screen.queryByLabelText(/^كلمة المرور/)).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: /حسابي/ })).toHaveAttribute('href', '/account')
  })

  it('puts the changes to the account, the password optional', () => {
    render(<UserEdit {...base} user={target} roles={roles} self={false} can={all} />)

    expect(screen.getByLabelText(/^كلمة المرور/)).not.toBeRequired()
    fireEvent.change(screen.getByLabelText(/الاسم الكامل/), { target: { value: 'سارة المطيري' } })
    fireEvent.click(screen.getByRole('button', { name: /حفظ التعديلات/ }))

    expect(sent.calls[0]).toMatchObject({ method: 'put', url: '/users/u-9', payload: { name: 'سارة المطيري', role: 'r1', password: '' } })
  })
})
