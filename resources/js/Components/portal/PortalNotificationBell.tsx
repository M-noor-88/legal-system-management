import { useEffect, useRef, useState } from 'react'
import { Bell, CheckCheck, Loader2 } from 'lucide-react'
import { router } from '@inertiajs/react'
import { cn } from '@/lib/utils'
import { useUnreadCount } from '@/lib/useUnreadCount'
import { useNotificationList } from '@/lib/useNotificationList'
import { portalLink } from '@/lib/portalLinks'
import type { AppNotification } from '@/types/models'

interface Props {
  initialUnread: number
  /** Scopes the cross-tab cache — a shared browser must not leak one account's badge to another. */
  clientId: string
}

/**
 * Notification bell for the client portal. Structurally identical to the staff
 * bell — the endpoints, the guard and the palette are the only differences.
 *
 * Both now share `useUnreadCount` and `useNotificationList`. They previously
 * carried two copies of the same polling loop, which is exactly how they drifted
 * apart in the first place (the staff one on Zustand, this one on local state).
 */
export function PortalNotificationBell({ initialUnread, clientId }: Props) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  const { count, set, refresh } = useUnreadCount({
    endpoint: '/portal/notifications/unread-count',
    scope: `portal:${clientId}`,
    initial: initialUnread,
  })

  const { items, loading, failed, load, setItems } = useNotificationList('/portal/notifications')

  // Keep in step with the count Inertia re-shares on every navigation.
  useEffect(() => {
    set(initialUnread)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialUnread])

  // Close on outside click.
  useEffect(() => {
    function onOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onOutside)
    return () => document.removeEventListener('mousedown', onOutside)
  }, [])

  function toggle() {
    const next = !open
    setOpen(next)

    if (next) {
      load()
      refresh()
    }
  }

  function markAllRead() {
    setItems((prev) => prev.map((n) => ({ ...n, read_at: n.read_at ?? new Date().toISOString() })))
    set(0)
    setOpen(false)
    router.post('/portal/notifications/read-all', {}, { preserveState: true, preserveScroll: true })
  }

  function clickItem(n: AppNotification) {
    if (!n.read_at) {
      setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, read_at: new Date().toISOString() } : x)))
      set((c) => c - 1)
      router.post(`/portal/notifications/${n.id}/read`, {}, { preserveState: true, preserveScroll: true })
    }
    // A legacy row may still point at a staff screen — mapped or dropped.
    const target = portalLink(n.data?.link)
    if (target) {
      setOpen(false)
      router.visit(target)
    }
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={toggle}
        className="relative grid size-10 place-items-center rounded-xl bg-[#16233f]/[0.05] text-[#27406f] transition-colors hover:bg-[#16233f]/[0.09]"
        aria-label="الإشعارات"
      >
        <Bell className="size-5" />
        {count > 0 && (
          <span className="absolute -left-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#d24a4a] px-1 text-[10px] font-bold text-white">
            {count > 99 ? '99+' : count}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute left-0 top-12 z-50 w-80 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <span className="text-sm font-semibold text-slate-800">الإشعارات</span>
            {count > 0 && (
              <button type="button" onClick={markAllRead} className="flex items-center gap-1 text-xs text-[#27406f] transition-colors hover:text-[#b8902a]">
                <CheckCheck className="size-3.5" />
                قراءة الكل
              </button>
            )}
          </div>

          <div className="max-h-96 divide-y divide-slate-50 overflow-y-auto">
            {loading && items.length === 0 ? (
              <div className="py-10 text-center">
                <Loader2 className="mx-auto mb-2 size-6 animate-spin text-slate-300" />
                <p className="text-sm text-slate-400">جارٍ التحميل…</p>
              </div>
            ) : failed && items.length === 0 ? (
              <div className="py-10 text-center">
                <Bell className="mx-auto mb-2 size-8 text-slate-200" />
                <p className="text-sm text-slate-400">تعذّر تحميل الإشعارات</p>
                <button
                  type="button"
                  onClick={() => load(true)}
                  className="mt-2 text-xs font-semibold text-[#27406f] underline underline-offset-4"
                >
                  إعادة المحاولة
                </button>
              </div>
            ) : items.length === 0 ? (
              <div className="py-10 text-center">
                <Bell className="mx-auto mb-2 size-8 text-slate-200" />
                <p className="text-sm text-slate-400">لا توجد إشعارات</p>
              </div>
            ) : (
              items.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => clickItem(n)}
                  className={cn(
                    'flex w-full items-start gap-3 px-4 py-3 text-right transition-colors hover:bg-slate-50',
                    !n.read_at && 'border-r-2 border-r-[#27406f] bg-[#e6f0fb]/50',
                  )}
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium leading-snug text-slate-800">{n.data?.title}</p>
                    <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-slate-500">{n.data?.body}</p>
                    <p className="mt-1 text-[10px] text-slate-400">{new Date(n.created_at).toLocaleString('ar-SA')}</p>
                  </div>
                  {!n.read_at && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-[#27406f]" />}
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  )
}
