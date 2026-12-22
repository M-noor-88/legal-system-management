import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import UserShow from '@/Pages/Users/Show'
import UsersIndex from '@/Pages/Users/Index'
import type { CustodyItem, UserProfile, UserRow } from '@/types/users'
import type { PageProps } from '@/types/inertia'

const { post } = vi.hoisted(() => ({ post: vi.fn() }))

vi.mock('@inertiajs/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@inertiajs/react')>()
  return {
    ...actual,
    Head: () => null,
    // Deferred props arrive in the test as plain props.
    Deferred: ({ children }: { children: React.ReactNode }) => <>{children}</>,
    usePage: vi.fn(() => ({
      props: { auth: { user: { id: '1', name: 'مشرف', role: 'x', is_active: true, permissions: {} } }, flash: {} },
      url: '/users/u-9', component: 'Users/Show',
    })),
    router: { visit: vi.fn(), get: vi.fn(), post, delete: vi.fn(), on: vi.fn(() => vi.fn()) },
  }
})

const user: UserProfile = {
  id: 'u-9', name: 'ماجد', email: 'majed@firm.sa', role: 'r1', role_label: 'محامٍ أول', role_is_super: false,
  is_active: true, last_login_at: null, phone: null, must_change_password: false, created_at: '2026-10-01T08:00:00Z',
  cases_count: 4, assigned_tasks_count: 2,
}
const custody: CustodyItem[] = [
  { key: 'cases', label: 'قضايا مفتوحة هو محاميها', count: 3, href: '/cases?lawyer_id=u-9' },
  { key: 'teams', label: 'عضوية في فرق قانونية لشركات', count: 1, href: null },
]
const page = { auth: { user: null }, flash: {} } as unknown as PageProps
const base = { ...page, self: false, canEdit: true, canToggle: true, canManageSessions: false }

beforeEach(() => { post.mockReset() })

describe('Users/Show — switching an account off', () => {
  it('names the role by the label the server sent', () => {
    render(<UserShow {...base} user={user} custody={[]} />)
    expect(screen.getByText('محامٍ أول')).toBeInTheDocument()
  })

  it('lists what the account holds, linking only where the viewer may go', () => {
    render(<UserShow {...base} user={user} custody={custody} />)

    const card = screen.getByRole('region', { name: 'العهدة المفتوحة' })
    expect(within(card).getByRole('link', { name: /قضايا مفتوحة/ })).toHaveAttribute('href', '/cases?lawyer_id=u-9')
    expect(within(card).queryByRole('link', { name: /فرق قانونية/ })).not.toBeInTheDocument()
    expect(within(card).getByText('عضوية في فرق قانونية لشركات')).toBeInTheDocument()
  })

  it('asks for an explicit acknowledgement before switching off a holder', () => {
    render(<UserShow {...base} user={user} custody={custody} />)
    fireEvent.click(screen.getByRole('button', { name: /تعطيل الحساب/ }))

    const dialog = screen.getByRole('dialog', { name: 'تعطيل حساب ماجد' })
    const confirm = within(dialog).getByRole('button', { name: /تعطيل الحساب/ })
    expect(confirm).toBeDisabled()

    fireEvent.click(within(dialog).getByRole('checkbox', { name: /راجعتُ العهدة المفتوحة/ }))
    expect(confirm).not.toBeDisabled()
    fireEvent.click(confirm)

    expect(post).toHaveBeenCalledWith('/users/u-9/toggle-active', { acknowledge_custody: true }, expect.anything())
  })

  it('switches off an empty-handed account without the tick', () => {
    render(<UserShow {...base} user={user} custody={[]} />)
    fireEvent.click(screen.getByRole('button', { name: /تعطيل الحساب/ }))

    const dialog = screen.getByRole('dialog')
    expect(within(dialog).queryByRole('checkbox')).not.toBeInTheDocument()
    fireEvent.click(within(dialog).getByRole('button', { name: /تعطيل الحساب/ }))
    expect(post).toHaveBeenCalledWith('/users/u-9/toggle-active', {}, expect.anything())
  })

  it('waits for the custody before letting the decision be made', () => {
    render(<UserShow {...base} user={user} custody={undefined} />)
    fireEvent.click(screen.getByRole('button', { name: /تعطيل الحساب/ }))

    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByRole('button', { name: /تعطيل الحساب/ })).toBeDisabled()
    expect(within(dialog).getByText(/جارٍ التحقق من العهدة/)).toBeInTheDocument()
  })

  it('reactivates in one click — nothing to acknowledge', () => {
    render(<UserShow {...base} user={{ ...user, is_active: false }} custody={custody} />)
    fireEvent.click(screen.getByRole('button', { name: /تفعيل الحساب/ }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(post).toHaveBeenCalledWith('/users/u-9/toggle-active', {}, expect.anything())
  })

  it('offers no switch on one\'s own account, and points to «حسابي»', () => {
    render(<UserShow {...base} user={user} self canToggle={false} />)

    expect(screen.queryByRole('button', { name: /تعطيل الحساب/ })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: /حسابي/ })).toHaveAttribute('href', '/account')
  })
})

describe('Users/Index', () => {
  const row: UserRow = { id: 'u-9', name: 'ماجد', email: 'majed@firm.sa', role: 'r1', role_label: 'محامٍ أول', role_is_super: false, is_active: false, last_login_at: null }
  const pageData = {
    data: [row], current_page: 1, last_page: 1, per_page: 20, total: 1, from: 1, to: 1, prev_page_url: null, next_page_url: null, links: [],
  }

  it('shows each account with the server\'s role label, its state and a real link', () => {
    render(<UsersIndex {...page} users={pageData as never} filters={{ search: null, role: null, is_active: null }} roles={[{ value: 'r1', name: 'محامٍ أول' }]} canCreate />)

    const table = screen.getByRole('table')
    expect(within(table).getByRole('link', { name: 'ماجد' })).toHaveAttribute('href', '/users/u-9')
    expect(within(table).getByText('محامٍ أول')).toBeInTheDocument()
    expect(within(table).getByText('معطَّل')).toBeInTheDocument()
    expect(within(table).getByText('لم يدخل بعد')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /مستخدم جديد/ })).toHaveAttribute('href', '/users/create')
  })
})
