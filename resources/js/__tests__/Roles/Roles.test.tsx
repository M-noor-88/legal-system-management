import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useState } from 'react'
import { emptyListGrants, PermissionMatrix, type CatalogGroup, type Grants } from '@/Components/domain/PermissionMatrix'
import RoleCreate from '@/Pages/Settings/Roles/Create'
import RoleEdit from '@/Pages/Settings/Roles/Edit'
import RolesIndex from '@/Pages/Settings/Roles/Index'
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
      props: { auth: { user: { id: '1', name: 'مشرف', role: 'x', is_active: true, is_super: true, permissions: {} } }, flash: {} },
      url: '/roles', component: 'Settings/Roles/Index',
    })),
    router: { visit: vi.fn(), get: vi.fn(), post: vi.fn(), delete: vi.fn(), on: vi.fn(() => vi.fn()) },
    useForm: statefulUseForm(React, sent),
  }
})

const catalog: CatalogGroup[] = [
  { group: 'cases', label: 'القضايا', items: [
    { key: 'cases.viewAny', label: 'عرض قائمة القضايا', scoped: false },
    { key: 'cases.view', label: 'عرض قضية', scoped: true },
  ] },
  { group: 'finance', label: 'المالية', items: [
    { key: 'finance.invoices.view', label: 'عرض فاتورة', scoped: true },
  ] },
]

function Harness({ initial = {} as Grants }) {
  const [grants, setGrants] = useState<Grants>(initial)
  return (
    <>
      <PermissionMatrix catalog={catalog} grants={grants} onChange={setGrants} />
      <output data-testid="grants">{JSON.stringify(grants)}</output>
    </>
  )
}
const grantsNow = () => JSON.parse(screen.getByTestId('grants').textContent ?? '{}') as Grants

beforeEach(() => { sent.calls = [] })

describe('PermissionMatrix', () => {
  it('ticks and unticks a whole group, and shows the mixed state between', () => {
    render(<Harness initial={{ 'cases.view': 'own' }} />)
    const group = screen.getByRole('checkbox', { name: 'كل صلاحيات «القضايا»' })
    expect(group).toHaveAttribute('aria-checked', 'mixed')

    fireEvent.click(group)
    // Ticking keeps the scope already chosen; it only adds what was missing.
    expect(grantsNow()).toEqual({ 'cases.view': 'own', 'cases.viewAny': 'all' })

    fireEvent.click(group)
    expect(grantsNow()).toEqual({})
  })

  it('narrows to what the search matches', () => {
    render(<Harness />)
    fireEvent.change(screen.getByRole('searchbox', { name: 'البحث في الصلاحيات' }), { target: { value: 'فاتورة' } })

    expect(screen.getByText('عرض فاتورة')).toBeInTheDocument()
    expect(screen.queryByText('عرض قضية')).not.toBeInTheDocument()
  })

  it('offers the scope toggle for every scoped permission — finance included — with aria-pressed', () => {
    render(<Harness initial={{ 'finance.invoices.view': 'own' }} />)
    const scope = screen.getByRole('group', { name: 'نطاق «عرض فاتورة»' })

    expect(within(scope).getByRole('button', { name: 'الخاصة به' })).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(within(scope).getByRole('button', { name: 'الكل' }))
    expect(grantsNow()['finance.invoices.view']).toBe('all')
  })

  it('warns when a list is granted without its record permission', () => {
    render(<Harness initial={{ 'cases.viewAny': 'all' }} />)
    expect(screen.getByText(/القائمة ستظهر فارغة/)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('checkbox', { name: 'عرض قضية' }))
    expect(screen.queryByText(/القائمة ستظهر فارغة/)).not.toBeInTheDocument()
  })

  it('emptyListGrants finds only list keys whose view key exists and is missing', () => {
    expect(emptyListGrants(catalog, { 'cases.viewAny': 'all' })).toEqual(['cases.viewAny'])
    expect(emptyListGrants(catalog, { 'cases.viewAny': 'all', 'cases.view': 'all' })).toEqual([])
    expect(emptyListGrants(catalog, { 'x.viewAny': 'all' })).toEqual([])
  })
})

describe('Roles pages', () => {
  const base = { auth: { user: null }, flash: {} } as unknown as PageProps

  it('a new role can start from an existing role\'s grants', () => {
    render(<RoleCreate {...base} catalog={catalog} templates={[{ id: 7, label: 'دور قائم', grants: { 'cases.view': 'own' } }]} />)

    fireEvent.change(screen.getByLabelText(/ابدأ من دور قائم/), { target: { value: '7' } })
    expect(screen.getByRole('checkbox', { name: 'عرض قضية' })).toBeChecked()

    fireEvent.change(screen.getByLabelText(/المعرّف/), { target: { value: 'paralegal' } })
    fireEvent.change(screen.getByLabelText(/اسم الدور/), { target: { value: 'مساعد' } })
    fireEvent.click(screen.getByRole('button', { name: /إنشاء الدور/ }))
    expect(sent.calls[0]).toMatchObject({ method: 'post', url: '/roles', payload: { key: 'paralegal', permissions: { 'cases.view': 'own' } } })
  })

  it('the edit page says how many accounts the save reaches', () => {
    render(<RoleEdit {...base} catalog={catalog} role={{ id: 3, key: 'r', label: 'دور', description: null, is_system: false, is_super: false, grants: {}, users_count: 4 }} />)
    expect(screen.getByText(/يسري الحفظ على/)).toHaveTextContent('4 حسابات')
  })

  it('a role in use cannot be deleted, and says why', () => {
    const role = (o: object) => ({ id: 1, key: 'k', label: 'دور', description: null, is_system: false, is_super: false, permissions_count: 3, users_count: 0, deletable: true, ...o })
    render(<RolesIndex {...base} permissionCount={10} roles={[
      role({ id: 1, label: 'فارغ' }),
      role({ id: 2, label: 'مستخدَم', users_count: 2, deletable: false }),
    ]} />)

    const [free, used] = within(screen.getByRole('list', { name: 'الأدوار' })).getAllByRole('listitem')
    expect(within(free).getByRole('button', { name: /حذف/ })).not.toBeDisabled()
    expect(within(used).getByRole('button', { name: /حذف/ })).toBeDisabled()
    expect(within(used).getByText('مُسنَد إلى مستخدمَين')).toBeInTheDocument()
  })
})
