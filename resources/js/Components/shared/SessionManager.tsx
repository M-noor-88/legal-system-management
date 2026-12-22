import { useState, type ReactNode } from 'react'
import { router } from '@inertiajs/react'
import { Info, LogOut, Monitor, Smartphone, Tablet } from 'lucide-react'
import { Card, CardHead, EmptyBlock, Pill } from '@/Components/dashboard/kit'
import { useConfirm } from '@/Components/ui/ConfirmDialog'
import { btn } from '@/Components/ui/buttonStyles'
import { cn } from '@/lib/utils'

export interface SessionInfo {
  id:              string
  ip_address:      string
  browser:         string
  platform:        string
  device_type:     string
  is_current:      boolean
  last_active_iso: string
}

interface Props {
  sessions:     SessionInfo[]
  canManage:    boolean
  revokeUrl:    (id: string) => string
  revokeAllUrl: string
}

function deviceIcon(type: string): ReactNode {
  if (type === 'mobile') return <Smartphone className="size-[18px]" aria-hidden="true" />
  if (type === 'tablet') return <Tablet className="size-[18px]" aria-hidden="true" />
  return <Monitor className="size-[18px]" aria-hidden="true" />
}

/** Arabic "x ago" using the platform Intl formatter. */
function timeAgo(iso: string): string {
  const diffSec = Math.round((new Date(iso).getTime() - Date.now()) / 1000)
  const rtf = new Intl.RelativeTimeFormat('ar', { numeric: 'auto' })
  const abs = Math.abs(diffSec)
  if (abs < 60)    return rtf.format(diffSec, 'second')
  if (abs < 3600)  return rtf.format(Math.round(diffSec / 60), 'minute')
  if (abs < 86400) return rtf.format(Math.round(diffSec / 3600), 'hour')
  return rtf.format(Math.round(diffSec / 86400), 'day')
}

/**
 * An account's active sessions and devices, with revoke controls. Reused on the
 * staff-user and the portal-client pages.
 *
 * Ending ANY session cycles the account's single "remember me" token, so every
 * remembered device signs in again — the footer says so before the click.
 */
export function SessionManager({ sessions, canManage, revokeUrl, revokeAllUrl }: Props) {
  const [busyId, setBusyId] = useState<string | null>(null)
  const { confirm, confirmDialog } = useConfirm()

  const revocable = sessions.filter((s) => !s.is_current).length

  function revokeOne(id: string) {
    setBusyId(id)
    router.delete(revokeUrl(id), { preserveScroll: true, onFinish: () => setBusyId(null) })
  }

  async function revokeAll() {
    const ok = await confirm({
      title: 'تسجيل الخروج من كل الأجهزة',
      message: 'تُنهى كل الجلسات النشطة لهذا الحساب وتُلغى ميزة «تذكّرني» على كل الأجهزة، فتحتاج جميعها إلى دخول جديد.',
      confirmLabel: 'نعم، سجّل الخروج',
      tone: 'danger',
    })
    if (ok) router.delete(revokeAllUrl, { preserveScroll: true })
  }

  return (
    <Card labelledBy="sessions-h">
      <CardHead id="sessions-h" icon={<Monitor className="size-4" />} title="الأجهزة والجلسات النشطة">
        <Pill tone={sessions.length ? 'success' : 'neutral'}>{sessions.length} نشطة</Pill>
      </CardHead>

      {sessions.length === 0 ? (
        <EmptyBlock icon={<Monitor />} title="لا توجد جلسات نشطة">لا يوجد تسجيل دخول نشط لهذا الحساب حالياً.</EmptyBlock>
      ) : (
        <>
          <ul className="divide-y divide-line-2">
            {sessions.map((s) => (
              <li key={s.id} className="flex items-center gap-3 px-4 py-3">
                <span aria-hidden="true" className={cn('grid size-10 shrink-0 place-items-center rounded-xl', s.is_current ? 'bg-success-soft text-success' : 'bg-navy-50 text-navy-700')}>
                  {deviceIcon(s.device_type)}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[13.5px] font-semibold text-ink">{s.browser} · {s.platform}</span>
                    {s.is_current && <Pill tone="success">الجلسة الحالية</Pill>}
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[12px] text-subtle">
                    <span dir="ltr" className="font-mono">{s.ip_address}</span>
                    <span>آخر نشاط: {timeAgo(s.last_active_iso)}</span>
                  </div>
                </div>
                {canManage && !s.is_current && (
                  <button
                    type="button"
                    onClick={() => revokeOne(s.id)}
                    disabled={busyId === s.id}
                    aria-label={`إنهاء جلسة ${s.browser} · ${s.platform}`}
                    className={btn('ghost', 'sm', 'border-danger-line text-danger hover:border-danger-line hover:bg-danger-soft')}
                  >
                    <LogOut aria-hidden="true" />
                    إنهاء
                  </button>
                )}
              </li>
            ))}
          </ul>

          {canManage && revocable > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line-2 px-4 py-3.5">
              <p className="flex items-center gap-1.5 text-[12px] text-subtle">
                <Info className="size-3.5 shrink-0" aria-hidden="true" />
                إنهاء أي جلسة يُلغي ميزة «تذكّرني» على كل أجهزة الحساب، فتحتاج جميعها إلى دخول جديد.
              </p>
              <button type="button" onClick={revokeAll} className={btn('danger', 'sm')}>
                <LogOut aria-hidden="true" />
                تسجيل الخروج من كل الأجهزة
              </button>
            </div>
          )}
        </>
      )}

      {confirmDialog}
    </Card>
  )
}
