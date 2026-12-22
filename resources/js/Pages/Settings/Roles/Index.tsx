import { Head, Link, router } from '@inertiajs/react'
import { KeyRound, Lock, Pencil, Plus, Shield, Trash2, Users as UsersIcon } from 'lucide-react'
import AppLayout from '@/Layouts/AppLayout'
import { PageHead } from '@/Components/list/PageHead'
import { SettingsTabs } from '@/Components/shared/SettingsTabs'
import { Pill } from '@/Components/dashboard/kit'
import { useConfirm } from '@/Components/ui/ConfirmDialog'
import { btn } from '@/Components/ui/buttonStyles'
import { countNoun } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { PageProps } from '@/types/inertia'

interface RoleRow {
  id: number
  key: string
  label: string
  description: string | null
  is_system: boolean
  is_super: boolean
  permissions_count: number
  users_count: number
  /** Not a system role and assigned to nobody — the server's two refusals. */
  deletable?: boolean
}

interface Props extends PageProps {
  roles: RoleRow[]
  permissionCount: number
}

const PERMISSIONS = { one: 'صلاحية واحدة', two: 'صلاحيتان', few: 'صلاحيات', many: 'صلاحية' }
const USERS = { one: 'مستخدم واحد', two: 'مستخدمان', few: 'مستخدمين', many: 'مستخدماً' }
/** After a preposition: «مُسنَد إلى مستخدمَين». */
const USERS_GEN = { ...USERS, two: 'مستخدمَين' }

export default function RolesIndex({ roles, permissionCount }: Props) {
  const { confirm, confirmDialog } = useConfirm()

  async function remove(role: RoleRow) {
    const ok = await confirm({
      title: `حذف الدور «${role.label}»`,
      message: 'لا يمكن التراجع عن الحذف. لا حسابات على هذا الدور، فلا يتأثر أحد.',
      confirmLabel: 'حذف الدور',
      tone: 'danger',
    })
    if (ok) router.delete(`/roles/${role.id}`, { preserveScroll: true })
  }

  return (
    <AppLayout title="الأدوار والصلاحيات">
      <Head title="الأدوار والصلاحيات" />

      <div className="px-4 pb-12 pt-4 sm:px-6 sm:pb-14 sm:pt-[22px]">
        <PageHead
          icon={<Shield />}
          title="الأدوار والصلاحيات"
          sub="كل دور مجموعة صلاحيات بنطاقاتها؛ وكل حساب يحمل دوراً واحداً."
          actions={(
            <Link href="/roles/create" className={btn('primary')}>
              <Plus aria-hidden="true" />
              دور جديد
            </Link>
          )}
        />
        <SettingsTabs />

        <ul aria-label="الأدوار" className="grid gap-2.5">
          {roles.map((role) => {
            const deletable = role.deletable ?? (!role.is_system && role.users_count === 0)
            const reason = role.is_system
              ? 'دور نظامي لا يُحذف'
              : role.users_count > 0 ? `مُسنَد إلى ${countNoun(role.users_count, USERS_GEN)}` : null

            return (
              <li key={role.id} className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-line bg-white px-4 py-3.5 shadow-card">
                <div className="flex min-w-0 items-center gap-3.5">
                  <span aria-hidden="true" className={cn('grid size-11 shrink-0 place-items-center rounded-xl', role.is_super ? 'bg-navy-900 text-gold-400' : 'bg-navy-50 text-navy-800')}>
                    <Shield className="size-5" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-[14px] font-bold text-ink">{role.label}</h2>
                      <span className="font-mono text-[11px] text-faint" dir="ltr">{role.key}</span>
                      {role.is_system && <Pill tone="neutral" dot={false}><Lock className="size-3" aria-hidden="true" />نظامي</Pill>}
                      {role.is_super && <Pill tone="gold" dot={false}>كامل الصلاحيات</Pill>}
                    </div>
                    {role.description && <p className="mt-0.5 truncate text-[12.5px] text-subtle">{role.description}</p>}
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-muted">
                      <span className="inline-flex items-center gap-1">
                        <KeyRound className="size-3.5 text-faint" aria-hidden="true" />
                        {role.is_super ? `كل الصلاحيات (${permissionCount})` : countNoun(role.permissions_count, PERMISSIONS)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <UsersIcon className="size-3.5 text-faint" aria-hidden="true" />
                        {role.users_count > 0 ? countNoun(role.users_count, USERS) : 'لا مستخدمين'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <Link href={`/roles/${role.id}/edit`} className={btn('ghost', 'sm')}>
                    <Pencil aria-hidden="true" />
                    تعديل
                  </Link>
                  {deletable ? (
                    <button type="button" onClick={() => remove(role)} className={btn('ghost', 'sm', 'border-danger-line text-danger hover:border-danger-line hover:bg-danger-soft')}>
                      <Trash2 aria-hidden="true" />
                      حذف
                    </button>
                  ) : (
                    // Disabled WITH its reason, not hidden: the admin learns why
                    // the role stays rather than hunting for a missing button.
                    <span className="inline-flex items-center gap-2">
                      <button type="button" disabled aria-describedby={`role-${role.id}-why`} className={btn('ghost', 'sm')}>
                        <Trash2 aria-hidden="true" />
                        حذف
                      </button>
                      <span id={`role-${role.id}-why`} className="text-[11.5px] text-subtle">{reason}</span>
                    </span>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      </div>

      {confirmDialog}
    </AppLayout>
  )
}
