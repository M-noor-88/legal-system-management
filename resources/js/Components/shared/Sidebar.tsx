import { useCallback, useEffect, useRef, useState, type FocusEvent, type MouseEvent } from 'react'
import { createPortal } from 'react-dom'
import { Link, usePage } from '@inertiajs/react'
import { ChevronDown, PanelRightClose, PanelRightOpen, Scale, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { usePermissions } from '@/lib/permissions'
import { NAV_GROUPS, activeNavHref } from '@/config/navigation'
import { Ornament } from '@/Components/shell/Ornament'

interface SidebarProps {
  /** Desktop: the 76px icon rail instead of the full 264px column. */
  collapsed: boolean
  /** Below `lg` the sidebar is an off-canvas drawer. */
  isDesktop: boolean
  drawerOpen: boolean
  onToggleCollapsed: () => void
  onCloseDrawer: () => void
}

const GROUP_KEY = 'lcms.sidebar.group.'
const SCROLL_KEY = 'lcms.sidebar.scroll'

function readClosedGroups(): Record<string, boolean> {
  const closed: Record<string, boolean> = {}
  try {
    for (const g of NAV_GROUPS) closed[g.key] = window.localStorage.getItem(GROUP_KEY + g.key) === 'closed'
  } catch {
    /* storage blocked — every group open */
  }
  return closed
}

/**
 * The staff navigation.
 *
 * - **Own scroll.** The column is `100vh` and sticky; only the nav list scrolls,
 *   and its position survives page changes (sessionStorage).
 * - **Collapsible.** A 76px icon rail on desktop (state owned by AppLayout and
 *   remembered); each group folds too. In the rail every icon still has its
 *   name — as an `sr-only` label and as a tooltip.
 * - **A drawer below `lg`**, inert while closed so Tab never lands off-screen.
 * - Items are permission-shaped: an item the user may not open is not rendered.
 */
export default function Sidebar({ collapsed, isDesktop, drawerOpen, onToggleCollapsed, onCloseDrawer }: SidebarProps) {
  const { url } = usePage()
  const { can } = usePermissions()
  const rail = isDesktop && collapsed

  const groups = NAV_GROUPS
    .map((g) => ({ ...g, items: g.items.filter((i) => i.permission === null || can(i.permission)) }))
    .filter((g) => g.items.length > 0)

  const activeHref = activeNavHref(url, groups.flatMap((g) => g.items.map((i) => i.href)))

  const [closedGroups, setClosedGroups] = useState<Record<string, boolean>>(readClosedGroups)

  function toggleGroup(key: string) {
    setClosedGroups((prev) => {
      const next = { ...prev, [key]: !prev[key] }
      try {
        window.localStorage.setItem(GROUP_KEY + key, next[key] ? 'closed' : 'open')
      } catch {
        /* not remembered — still toggles */
      }
      return next
    })
  }

  /* ── Scroll position, kept across page visits ── */
  const navRef = useRef<HTMLElement>(null)
  const frame = useRef(0)

  useEffect(() => {
    const nav = navRef.current
    if (!nav) return

    try {
      const saved = Number(window.sessionStorage.getItem(SCROLL_KEY))
      if (saved > 0) nav.scrollTop = saved
    } catch {
      /* ignore */
    }

    // Keep the current page's item visible after a restore.
    const active = nav.querySelector<HTMLElement>('[aria-current="page"]')
    if (active && typeof active.scrollIntoView === 'function') {
      const a = active.getBoundingClientRect(), n = nav.getBoundingClientRect()
      if (a.top < n.top || a.bottom > n.bottom) active.scrollIntoView({ block: 'nearest' })
    }

    return () => cancelAnimationFrame(frame.current)
  }, [])

  function onNavScroll() {
    hideTip()
    cancelAnimationFrame(frame.current)
    frame.current = requestAnimationFrame(() => {
      try {
        window.sessionStorage.setItem(SCROLL_KEY, String(Math.round(navRef.current?.scrollTop ?? 0)))
      } catch {
        /* ignore */
      }
    })
  }

  /* ── Rail tooltips — rendered in a portal: the scrolling nav would clip them ── */
  const [tip, setTip] = useState<{ label: string; top: number; right: number } | null>(null)
  const hideTip = useCallback(() => setTip(null), [])

  function showTip(e: MouseEvent<HTMLElement> | FocusEvent<HTMLElement>, label: string) {
    if (!rail) return
    const r = e.currentTarget.getBoundingClientRect()
    // Anchored by its right edge 10px left of the rail item — no width needed.
    setTip({ label, top: r.top + r.height / 2, right: window.innerWidth - r.left + 10 })
  }

  useEffect(() => {
    if (!rail) setTip(null)
  }, [rail])

  // An opened drawer takes focus, so the keyboard lands inside it.
  useEffect(() => {
    if (!isDesktop && drawerOpen) {
      const target = navRef.current?.querySelector<HTMLElement>('[aria-current="page"]') ?? navRef.current?.querySelector<HTMLElement>('a')
      target?.focus()
    }
  }, [isDesktop, drawerOpen])

  const tipHandlers = (label: string) => ({
    onMouseEnter: (e: MouseEvent<HTMLElement>) => showTip(e, label),
    onMouseLeave: hideTip,
    onFocus: (e: FocusEvent<HTMLElement>) => showTip(e, label),
    onBlur: hideTip,
  })

  const collapseLabel = collapsed ? 'توسيع القائمة' : 'طيّ القائمة'

  return (
    <aside
      id="app-sidebar"
      aria-label="التنقل الرئيسي"
      inert={!isDesktop && !drawerOpen}
      className={cn(
        'z-50 flex flex-col overflow-hidden bg-navy-900 text-white',
        isDesktop
          ? cn('sticky top-0 h-screen shrink-0 transition-[width] duration-200 ease-out motion-reduce:transition-none', rail ? 'w-[76px]' : 'w-[264px]')
          : cn(
              'fixed inset-y-0 start-0 h-dvh w-[min(300px,86vw)] shadow-pop transition-transform duration-200 ease-out motion-reduce:transition-none',
              drawerOpen ? 'translate-x-0' : 'translate-x-full',
            ),
      )}
    >
      {/* Brand */}
      <div className={cn('relative z-[1] flex h-[60px] shrink-0 items-center gap-3 border-b border-white/[0.07]', rail ? 'justify-center' : 'px-4')}>
        <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-gold-500 text-navy-900">
          <Scale className="size-5" aria-hidden="true" />
        </span>
        {!rail && (
          <div className="min-w-0 leading-tight">
            <div className="truncate text-[14px] font-extrabold">نظام إدارة القضايا</div>
            <div className="truncate text-[11.5px] font-semibold text-gold-400">مكاتب المحاماة</div>
          </div>
        )}
      </div>

      {/* Navigation — its own scroll */}
      <nav
        ref={navRef}
        onScroll={onNavScroll}
        aria-label="أقسام النظام"
        className="app-sidebar-nav relative z-[1] min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-2.5 pb-6 pt-1.5"
      >
        {groups.map((group) => {
          const open = rail || !closedGroups[group.key]
          const listId = `nav-group-${group.key}`

          return (
            <div key={group.key}>
              {rail ? (
                <div aria-hidden="true" className="flex justify-center pb-2 pt-3">
                  <span className="h-px w-[22px] bg-white/[0.14]" />
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => toggleGroup(group.key)}
                  aria-expanded={open}
                  aria-controls={listId}
                  className="flex w-full items-center justify-between rounded-md px-2.5 pb-1.5 pt-3.5 text-[11.5px] font-bold text-white/60 transition-colors hover:text-white/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-400/60"
                >
                  <span>{group.label}</span>
                  <ChevronDown className={cn('size-3.5 transition-transform motion-reduce:transition-none', !open && 'rotate-90')} aria-hidden="true" />
                </button>
              )}

              <ul id={listId} hidden={!open} className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon
                  const active = item.href === activeHref

                  return (
                    <li key={item.key}>
                      <Link
                        href={item.href}
                        aria-current={active ? 'page' : undefined}
                        onClick={() => { if (!isDesktop) onCloseDrawer() }}
                        {...tipHandlers(item.label)}
                        className={cn(
                          'group relative flex h-10 items-center gap-3 rounded-lg text-[13.5px] transition-colors duration-150',
                          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-400/70',
                          rail ? 'justify-center' : 'px-3',
                          active
                            ? 'bg-gold-500/[0.14] font-bold text-white'
                            : 'font-medium text-white/75 hover:bg-white/[0.06] hover:text-white',
                        )}
                      >
                        {active && (
                          <span aria-hidden="true" className="absolute -start-2.5 inset-y-[9px] w-[3px] rounded-e-[3px] bg-gold-500" />
                        )}
                        <Icon
                          aria-hidden="true"
                          className={cn('size-[18px] shrink-0 transition-colors', active ? 'text-gold-400' : 'text-white/60 group-hover:text-white')}
                        />
                        <span className={rail ? 'sr-only' : 'truncate'}>{item.label}</span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </div>
          )
        })}
      </nav>

      {/* Footer — collapse (desktop) / close (drawer) */}
      <div className="relative z-[1] shrink-0 border-t border-white/[0.07] p-2.5">
        {isDesktop ? (
          <button
            type="button"
            onClick={onToggleCollapsed}
            aria-label={collapseLabel}
            {...tipHandlers(collapseLabel)}
            className={cn(
              'flex h-[38px] w-full items-center gap-2.5 rounded-lg text-[12.5px] font-medium text-white/70 transition-colors hover:bg-white/[0.06] hover:text-white',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-400/70',
              rail ? 'justify-center' : 'px-3',
            )}
          >
            {collapsed
              ? <PanelRightOpen className="size-4 shrink-0" aria-hidden="true" />
              : <PanelRightClose className="size-4 shrink-0" aria-hidden="true" />}
            {!rail && (
              <>
                <span>{collapseLabel}</span>
                <kbd dir="ltr" className="ms-auto rounded border border-b-2 border-white/15 bg-white/[0.06] px-1.5 font-mono text-[10.5px] text-white/70">[</kbd>
              </>
            )}
          </button>
        ) : (
          <button
            type="button"
            onClick={onCloseDrawer}
            className="flex h-[38px] w-full items-center gap-2.5 rounded-lg px-3 text-[12.5px] font-medium text-white/70 transition-colors hover:bg-white/[0.06] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-400/70"
          >
            <X className="size-4 shrink-0" aria-hidden="true" />
            <span>إغلاق القائمة</span>
          </button>
        )}
      </div>

      <Ornament tone="gold" className="ornament-rise absolute inset-x-0 bottom-0 h-[300px] opacity-[0.11]" />

      {tip && typeof document !== 'undefined' && createPortal(
        <div
          role="tooltip"
          style={{ top: tip.top, right: tip.right }}
          className="pointer-events-none fixed z-[90] -translate-y-1/2 whitespace-nowrap rounded-[7px] bg-navy-950 px-2.5 py-1.5 text-[12px] font-semibold text-white shadow-pop"
        >
          {tip.label}
        </div>,
        document.body,
      )}
    </aside>
  )
}
