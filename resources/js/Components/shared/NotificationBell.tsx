import { useEffect, useRef, useState } from 'react'
import { Bell, CheckCheck, Loader2 } from 'lucide-react'
import { router } from '@inertiajs/react'
import { cn } from '@/lib/utils'
import { useUnreadCount } from '@/lib/useUnreadCount'
import { useNotificationList } from '@/lib/useNotificationList'
import { formatInstant } from '@/lib/format'
import type { AppNotification } from '@/types/models'

interface Props {
    /** Server-rendered badge value — refreshed by `share()` on every navigation. */
    initialUnread: number
    /** Scopes the cross-tab cache to this account. */
    userId: string
}

/**
 * The staff notification bell.
 *
 * State lives in two focused hooks rather than a Zustand store: the store held
 * `unreadCount` and the list as separate fields, and the poller wrote only the
 * former — so the badge and the panel routinely disagreed. Here the count has
 * exactly one owner and the list is fetched fresh whenever the panel opens, so
 * disagreement is not representable.
 */
export function NotificationBell({ initialUnread, userId }: Props) {
    const [open, setOpen] = useState(false)
    const ref = useRef<HTMLDivElement>(null)

    const { count, set, refresh } = useUnreadCount({
        endpoint: '/notifications/unread-count',
        scope: `staff:${userId}`,
        initial: initialUnread,
    })

    const { items, loading, failed, load, setItems } = useNotificationList('/notifications')

    // Every Inertia navigation carries a fresh count. Adopting it here is why an
    // actively browsing user effectively never polls.
    useEffect(() => {
        set(initialUnread)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [initialUnread])

    // Close dropdown on outside click.
    useEffect(() => {
        function onOutside(e: MouseEvent) {
            if (ref.current && !ref.current.contains(e.target as Node)) {
                setOpen(false)
            }
        }
        document.addEventListener('mousedown', onOutside)
        return () => document.removeEventListener('mousedown', onOutside)
    }, [])

    function toggle() {
        const next = !open
        setOpen(next)

        if (next) {
            load()      // cached for a few seconds, so open/close/open is one request
            refresh()   // and make sure the badge is not stale at the moment of looking
        }
    }

    function handleMarkAllRead() {
        setItems((prev) => prev.map((n) => ({ ...n, read_at: n.read_at ?? new Date().toISOString() })))
        set(0)
        setOpen(false)
        router.post('/notifications/read-all', {}, { preserveState: true, preserveScroll: true })
    }

    function handleNotificationClick(n: AppNotification) {
        if (!n.read_at) {
            setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, read_at: new Date().toISOString() } : x)))
            set((c) => c - 1)
            router.post(`/notifications/${n.id}/read`, {}, { preserveState: true, preserveScroll: true })
        }
        if (n.data?.link) {
            setOpen(false)
            router.visit(n.data.link)
        }
    }

    // Escape closes the panel and hands focus back to the bell.
    useEffect(() => {
        if (!open) return
        function onKey(e: KeyboardEvent) {
            if (e.key === 'Escape') {
                setOpen(false)
                ref.current?.querySelector('button')?.focus()
            }
        }
        document.addEventListener('keydown', onKey)
        return () => document.removeEventListener('keydown', onKey)
    }, [open])

    return (
        <div ref={ref} className="relative">
            <button
                type="button"
                onClick={toggle}
                aria-haspopup="dialog"
                aria-expanded={open}
                className={cn(
                    'relative grid size-[38px] place-items-center rounded-[10px] text-muted transition-colors',
                    'hover:bg-navy-50 hover:text-navy-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-500/70',
                    open && 'bg-navy-50 text-navy-800',
                )}
                aria-label="الإشعارات"
            >
                <Bell className="size-[18px]" aria-hidden="true" />
                {count > 0 && (
                    <span dir="ltr" className="absolute end-[3px] top-[3px] grid h-[18px] min-w-[18px] place-items-center rounded-full border-2 border-white bg-danger px-1 text-[10px] font-extrabold leading-none text-white">
                        {count > 99 ? '99+' : count}
                    </span>
                )}
            </button>

            {open && (
                <div role="dialog" aria-label="الإشعارات" className="absolute end-0 top-[calc(100%+10px)] z-50 w-[360px] max-w-[calc(100vw-24px)] overflow-hidden rounded-xl border border-line bg-white shadow-pop">
                    {/* Header */}
                    <div className="flex items-center justify-between border-b border-line-2 px-4 py-3">
                        <span className="text-[14px] font-bold text-ink">الإشعارات</span>
                        {count > 0 && (
                            <button
                                type="button"
                                onClick={handleMarkAllRead}
                                className="flex items-center gap-1 rounded text-[12.5px] font-bold text-navy-700 transition-colors hover:text-gold-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-500/70"
                            >
                                <CheckCheck className="size-3.5" aria-hidden="true" />
                                قراءة الكل
                            </button>
                        )}
                    </div>

                    {/* List */}
                    <div className="max-h-96 overflow-y-auto p-1">
                        {loading && items.length === 0 ? (
                            <div className="py-10 text-center">
                                <Loader2 className="mx-auto mb-2 size-6 animate-spin text-faint" aria-hidden="true" />
                                <p className="text-sm text-subtle">جارٍ التحميل…</p>
                            </div>
                        ) : failed && items.length === 0 ? (
                            <div className="py-10 text-center">
                                <Bell className="mx-auto mb-2 size-8 text-line" aria-hidden="true" />
                                <p className="text-sm text-subtle">تعذّر تحميل الإشعارات</p>
                                <button
                                    type="button"
                                    onClick={() => load(true)}
                                    className="mt-2 text-xs font-bold text-navy-700 underline underline-offset-4"
                                >
                                    إعادة المحاولة
                                </button>
                            </div>
                        ) : items.length === 0 ? (
                            <div className="py-10 text-center">
                                <Bell className="mx-auto mb-2 size-8 text-line" aria-hidden="true" />
                                <p className="text-sm text-subtle">لا توجد إشعارات</p>
                            </div>
                        ) : (
                            items.map((n) => (
                                <button
                                    key={n.id}
                                    type="button"
                                    onClick={() => handleNotificationClick(n)}
                                    className={cn(
                                        'flex w-full items-start gap-3 rounded-[9px] px-3 py-2.5 text-start transition-colors',
                                        'hover:bg-navy-25 focus-visible:bg-navy-25 focus-visible:outline-none',
                                    )}
                                >
                                    <div className="min-w-0 flex-1">
                                        <p className={cn('text-[13px] leading-snug text-ink', n.read_at ? 'font-medium text-ink-2' : 'font-bold')}>
                                            {n.data?.title}
                                        </p>
                                        <p className="mt-0.5 line-clamp-2 text-[12px] leading-relaxed text-muted">
                                            {n.data?.body}
                                        </p>
                                        <p className="mt-1 text-[11px] text-subtle">
                                            {formatInstant(n.created_at)}
                                        </p>
                                    </div>
                                    {!n.read_at && (
                                        <span aria-hidden="true" className="mt-1.5 size-2 shrink-0 rounded-full bg-gold-500" />
                                    )}
                                </button>
                            ))
                        )}
                    </div>
                </div>
            )}
        </div>
    )
}
