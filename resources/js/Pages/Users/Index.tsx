import { Head, Link, router } from '@inertiajs/react'
import { Search, ShieldCheck, UserPlus, Users, X } from 'lucide-react'
import AppLayout from '@/Layouts/AppLayout'
import { FilterSelect, ListToolbar, SearchInput } from '@/Components/list/ListToolbar'
import { AppliedBar, type AppliedChip } from '@/Components/list/AppliedBar'
import { ListEmpty, PageHead } from '@/Components/list/PageHead'
import { useListQuery } from '@/Components/list/useListQuery'
import {
  LIST_TABLE, LIST_TBODY, LIST_TD, LIST_TD_MAIN, LIST_TH, LIST_THEAD, LIST_TR,
} from '@/Components/list/tableStyles'
import { Initial, Pill } from '@/Components/dashboard/kit'
import { Pager } from '@/Components/ui/DataTable'
import { btn } from '@/Components/ui/buttonStyles'
import { formatInstant } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { PaginatedData } from '@/types/models'
import type { PageProps } from '@/types/inertia'
import type { RoleOption, UserFilters, UserRow } from '@/types/users'

interface Props extends PageProps {
  users: PaginatedData<UserRow>
  filters: UserFilters
  roles: RoleOption[]
  canCreate: boolean
}

const ACCOUNTS = { one: 'حساب واحد', two: 'حسابين', few: 'حسابات', many: 'حساباً' }

/** The office's staff accounts — who they are, what role they hold, whether they can sign in. */
export default function UsersIndex({ users, filters, roles, canCreate }: Props) {
  const { apply, clear, fetching } = useListQuery('/users', filters, { only: ['users', 'filters'] })

  const roleName = (key: string) => roles.find((r) => r.value === key)?.name ?? key
  const filtered = Boolean(filters.search || filters.role || filters.is_active)

  const applied: AppliedChip[] = [
    ...(filters.search ? [{ key: 'search', label: `بحث: ${filters.search}`, onRemove: () => apply({ search: null }) }] : []),
    ...(filters.role ? [{ key: 'role', label: `الدور: ${roleName(filters.role)}`, onRemove: () => apply({ role: null }) }] : []),
    ...(filters.is_active ? [{ key: 'is_active', label: filters.is_active === '1' ? 'النشطون' : 'المعطَّلون', onRemove: () => apply({ is_active: null }) }] : []),
  ]

  const createButton = canCreate && (
    <Link href="/users/create" className={btn('primary')}>
      <UserPlus aria-hidden="true" />
      مستخدم جديد
    </Link>
  )

  return (
    <AppLayout title="المستخدمون">
      <Head title="المستخدمون" />

      <div className="px-4 pb-12 pt-4 sm:px-6 sm:pb-14 sm:pt-[22px]">
        <PageHead
          icon={<ShieldCheck />}
          title="المستخدمون"
          sub="حسابات موظفي المكتب: الدور الذي يحدّد صلاحياتهم، وحالة الدخول."
          actions={createButton}
        />

        <section aria-label="قائمة المستخدمين" className="flex min-w-0 flex-col rounded-xl border border-line bg-white shadow-card">
          <ListToolbar>
            <SearchInput
              value={filters.search}
              onSearch={(term) => apply({ search: term })}
              label="البحث في المستخدمين"
              placeholder="الاسم أو البريد الإلكتروني…"
            />
            <FilterSelect label="الدور" value={filters.role ?? ''} onChange={(v) => apply({ role: v })}>
              <option value="">كل الأدوار</option>
              {roles.map((r) => <option key={r.value} value={r.value}>{r.name}</option>)}
            </FilterSelect>
            <FilterSelect label="الحالة" value={filters.is_active ?? ''} onChange={(v) => apply({ is_active: v })}>
              <option value="">كل الحالات</option>
              <option value="1">نشط</option>
              <option value="0">معطَّل</option>
            </FilterSelect>
          </ListToolbar>

          <AppliedBar
            chips={applied}
            onClearAll={() => clear()}
            range={{ from: users.from, to: users.to, total: users.total }}
            unit={ACCOUNTS}
          />

          <div aria-busy={fetching} className={cn('transition-opacity duration-150', fetching && 'opacity-50')}>
            {users.data.length === 0 ? (
              filtered ? (
                <ListEmpty
                  icon={<Search />}
                  title="لا حسابات مطابقة"
                  actions={(
                    <button type="button" onClick={() => clear()} className={btn('ghost', 'sm')}>
                      <X aria-hidden="true" />
                      مسح كل عوامل التصفية
                    </button>
                  )}
                >
                  البحث يشمل الاسم والبريد الإلكتروني.
                </ListEmpty>
              ) : (
                <ListEmpty icon={<Users />} title="لا حسابات بعد" actions={createButton}>
                  أضف حساباً لكل موظف، واختر له الدور الذي يحدّد ما يستطيع فعله.
                </ListEmpty>
              )
            ) : (
              <div className="overflow-x-auto max-[760px]:overflow-visible">
                <table className={LIST_TABLE}>
                  <thead className={LIST_THEAD}>
                    <tr>
                      <th scope="col" className={LIST_TH}>المستخدم</th>
                      <th scope="col" className={LIST_TH}>الدور</th>
                      <th scope="col" className={LIST_TH}>الحالة</th>
                      <th scope="col" className={LIST_TH}>آخر دخول</th>
                    </tr>
                  </thead>
                  <tbody className={LIST_TBODY}>
                    {users.data.map((u) => <UserRowView key={u.id} user={u} />)}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {users.data.length > 0 && <Pager page={users} unitLabel="حساب" showRange={false} />}
        </section>
      </div>
    </AppLayout>
  )
}

function UserRowView({ user }: { user: UserRow }) {
  const href = `/users/${user.id}`

  return (
    <tr onClick={() => router.visit(href)} className={LIST_TR}>
      <td data-l="المستخدم" className={cn(LIST_TD, LIST_TD_MAIN)}>
        <div className="flex min-w-0 items-center gap-2.5">
          <Initial name={user.name} size="md" />
          <div className="min-w-0">
            {/* The row is clickable; the name is the real link for keyboard and screen readers. */}
            <Link href={href} onClick={(e) => e.stopPropagation()} className="block truncate font-bold text-navy-900 hover:text-navy-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-500/70">
              {user.name}
            </Link>
            <span dir="ltr" className="block truncate text-end text-[12px] text-subtle">{user.email}</span>
          </div>
        </div>
      </td>
      <td data-l="الدور" className={LIST_TD}>
        <Pill tone={user.role_is_super ? 'gold' : 'navy'} dot={false}>{user.role_label}</Pill>
      </td>
      <td data-l="الحالة" className={LIST_TD}>
        <Pill tone={user.is_active ? 'success' : 'neutral'}>{user.is_active ? 'نشط' : 'معطَّل'}</Pill>
      </td>
      <td data-l="آخر دخول" className={cn(LIST_TD, 'whitespace-nowrap text-[12.5px] text-muted')}>
        {user.last_login_at ? formatInstant(user.last_login_at) : 'لم يدخل بعد'}
      </td>
    </tr>
  )
}
