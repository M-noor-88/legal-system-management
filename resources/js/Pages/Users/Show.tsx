import { useState } from 'react'
import { Deferred, Head, Link, router } from '@inertiajs/react'
import {
  Briefcase, Calendar, ClipboardList, KeyRound, LogIn, Pencil, Power, ShieldCheck, UserRound,
} from 'lucide-react'
import AppLayout from '@/Layouts/AppLayout'
import { Marker, Masthead } from '@/Components/record/Masthead'
import { Card, CardHead, EmptyBlock } from '@/Components/dashboard/kit'
import { SessionManager, type SessionInfo } from '@/Components/shared/SessionManager'
import { CustodyList } from '@/Components/users/CustodyList'
import { DeactivateDialog } from '@/Components/users/DeactivateDialog'
import { btn } from '@/Components/ui/buttonStyles'
import { formatInstant, formatInstantLong } from '@/lib/format'
import type { PageProps } from '@/types/inertia'
import type { CustodyItem, UserProfile } from '@/types/users'

interface Props extends PageProps {
  user: UserProfile
  /** The viewer's own account. */
  self: boolean
  canEdit: boolean
  canToggle: boolean
  canManageSessions: boolean
  /** Deferred, and absent unless `canManageSessions` (SEC-06). */
  sessions?: SessionInfo[]
  /** Deferred, and absent unless `canToggle` (PLT-16 a). */
  custody?: CustodyItem[]
}

/** A staff account's file: who, which role, what they hold, where they are signed in. */
export default function UserShow({ user, self, canEdit, canToggle, canManageSessions, sessions, custody }: Props) {
  const [deactivating, setDeactivating] = useState(false)
  const [processing, setProcessing] = useState(false)

  function toggle(acknowledged = false) {
    setProcessing(true)
    router.post(`/users/${user.id}/toggle-active`, acknowledged ? { acknowledge_custody: true } : {}, {
      preserveScroll: true,
      onSuccess: () => setDeactivating(false),
      onFinish: () => setProcessing(false),
    })
  }

  const actions = (
    <>
      {self && (
        <Link href="/account" className={btn('ghost')}>
          <UserRound aria-hidden="true" />
          حسابي
        </Link>
      )}
      {canEdit && (
        <Link href={`/users/${user.id}/edit`} className={btn('ghost')}>
          <Pencil aria-hidden="true" />
          تعديل
        </Link>
      )}
      {canToggle && (user.is_active ? (
        <button type="button" onClick={() => setDeactivating(true)} className={btn('ghost', 'md', 'border-danger-line text-danger hover:border-danger-line hover:bg-danger-soft')}>
          <Power aria-hidden="true" />
          تعطيل الحساب
        </button>
      ) : (
        <button type="button" onClick={() => toggle()} disabled={processing} className={btn('primary')}>
          <Power aria-hidden="true" />
          تفعيل الحساب
        </button>
      ))}
    </>
  )

  return (
    <AppLayout title={user.name}>
      <Head title={user.name} />

      <div className="grid gap-4 px-4 pb-12 pt-4 sm:px-6 sm:pb-14 sm:pt-[22px]">
        <Masthead
          icon={<ShieldCheck />}
          iconTone={user.role_is_super ? 'gold' : 'navy'}
          eyebrow={<>ملف مستخدم{self && ' · حسابك'}</>}
          title={user.name}
          meta={[
            { key: 'login', icon: <LogIn />, text: user.last_login_at ? `آخر دخول ${formatInstant(user.last_login_at)}` : 'لم يدخل بعد' },
            { key: 'created', icon: <Calendar />, text: `أُنشئ ${formatInstantLong(user.created_at)}` },
          ]}
          markers={(
            <>
              <Marker tone={user.role_is_super ? 'gold' : 'navy'}>{user.role_label}</Marker>
              <Marker tone={user.is_active ? 'success' : 'neutral'}>{user.is_active ? 'نشط' : 'معطَّل'}</Marker>
              {user.must_change_password && <Marker tone="warning">يغيّر كلمة المرور عند الدخول</Marker>}
            </>
          )}
          actions={actions}
          registry={[
            { label: 'البريد الإلكتروني', value: user.email, href: `mailto:${user.email}`, mono: false },
            { label: 'الجوال', value: user.phone, href: user.phone ? `tel:${user.phone}` : undefined },
          ]}
        />

        <div className="grid gap-4 min-[900px]:grid-cols-2">
          <Card labelledBy="work-h">
            <CardHead id="work-h" icon={<Briefcase className="size-4" />} title="العمل المسند" subtitle="كل ما أُسند إليه، مفتوحاً كان أو منتهياً" />
            <dl className="grid grid-cols-2 gap-3 p-4">
              <Figure icon={<Briefcase />} value={user.cases_count} label="قضية هو محاميها" />
              <Figure icon={<ClipboardList />} value={user.assigned_tasks_count} label="مهمة مسندة إليه" />
            </dl>
          </Card>

          {canToggle && (
            <Card labelledBy="custody-h">
              <CardHead
                id="custody-h"
                icon={<KeyRound className="size-4" />}
                tone={user.is_active ? 'navy' : 'warning'}
                title="العهدة المفتوحة"
                subtitle={user.is_active ? 'ما يبقى بلا متابعة إن عُطّل الحساب' : 'ما تركه الحساب المعطَّل بلا متابعة'}
              />
              <div className="p-4">
                <Deferred data="custody" fallback={<p className="text-[13px] text-subtle">جارٍ التحميل…</p>}>
                  {custody && custody.length > 0
                    ? <CustodyList items={custody} />
                    : <EmptyBlock icon={<KeyRound />} title="لا عهدة مفتوحة">لا قضايا مفتوحة، ولا جلسات قادمة، ولا مهام مفتوحة بيده.</EmptyBlock>}
                </Deferred>
              </div>
            </Card>
          )}
        </div>

        {canManageSessions && (
          <Deferred data="sessions" fallback={<p className="text-[13px] text-subtle">جارٍ تحميل الأجهزة…</p>}>
            <SessionManager
              sessions={sessions ?? []}
              canManage={canManageSessions}
              revokeUrl={(id) => `/users/${user.id}/sessions/${id}`}
              revokeAllUrl={`/users/${user.id}/sessions`}
            />
          </Deferred>
        )}
      </div>

      {canToggle && (
        <DeactivateDialog
          open={deactivating}
          name={user.name}
          custody={custody}
          processing={processing}
          onConfirm={(acknowledged) => toggle(acknowledged)}
          onClose={() => setDeactivating(false)}
        />
      )}
    </AppLayout>
  )
}

function Figure({ icon, value, label }: { icon: React.ReactNode; value: number; label: string }) {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-line-2 bg-surface-2 px-3 py-2.5">
      <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-lg bg-navy-50 text-navy-700 [&>svg]:size-[17px]">{icon}</span>
      {/* Term first in the markup, the figure first on screen. */}
      <div className="flex min-w-0 flex-col-reverse">
        <dt className="text-[12px] text-subtle">{label}</dt>
        <dd className="text-[20px] font-extrabold tabular-nums text-navy-900">{value}</dd>
      </div>
    </div>
  )
}
