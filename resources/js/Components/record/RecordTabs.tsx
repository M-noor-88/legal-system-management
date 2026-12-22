import { useRef, type KeyboardEvent, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { formatCount } from '@/lib/format'

export interface RecordTab<K extends string> {
  key: K
  label: string
  icon: ReactNode
  /** Rendered as a chip; `undefined` hides it. Counts come from the immediate summary. */
  count?: number
  danger?: boolean
}

export const tabId = (key: string) => `rtab-${key}`
export const panelId = (key: string) => `rpanel-${key}`

/**
 * The tab strip on a record page (inside the tab box). Pair with `useTabs`
 * from Components/advisory/TabStrip, which keeps the open tab in `?tab=`.
 */
export function RecordTabs<K extends string>({ tabs, active, onSelect, label }: {
  tabs: RecordTab<K>[]
  active: K
  onSelect: (key: K) => void
  label: string
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([])

  function onKeyDown(e: KeyboardEvent, index: number) {
    const step = e.key === 'ArrowLeft' ? 1 : e.key === 'ArrowRight' ? -1 : 0
    if (!step) return
    e.preventDefault()
    const next = (index + step + tabs.length) % tabs.length
    refs.current[next]?.focus()
    onSelect(tabs[next].key)
  }

  return (
    <div role="tablist" aria-label={label} className="flex gap-0.5 overflow-x-auto rounded-t-xl border-b border-line bg-white px-2.5">
      {tabs.map((t, i) => {
        const on = t.key === active
        return (
          <button
            key={t.key}
            ref={(el) => { refs.current[i] = el }}
            id={tabId(t.key)}
            type="button"
            role="tab"
            aria-selected={on}
            aria-controls={panelId(t.key)}
            tabIndex={on ? 0 : -1}
            onClick={() => onSelect(t.key)}
            onKeyDown={(e) => onKeyDown(e, i)}
            className={cn(
              '-mb-px inline-flex h-[46px] items-center gap-[7px] whitespace-nowrap border-b-2 px-3 text-[13px] transition-colors [&>svg]:size-4',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-gold-500/70',
              on ? 'border-gold-500 font-extrabold text-navy-900' : 'border-transparent font-semibold text-muted hover:text-navy-800',
            )}
          >
            {t.icon}
            {t.label}
            {t.count !== undefined && (
              <span dir="ltr" className={cn(
                'rounded-full px-[7px] text-[11px] font-bold leading-[19px] tabular-nums',
                t.danger ? 'bg-danger-soft text-danger' : 'bg-line-2 text-ink-2',
              )}>
                {formatCount(t.count)}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

/**
 * What a deferred tab shows while its data is in flight — rows shaped like the
 * table they stand for: a spinner says «something is happening», this says what.
 */
export function PanelSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="grid gap-2 p-4" aria-busy="true">
      <span className="sr-only" aria-live="polite">جارٍ التحميل…</span>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 rounded-[10px] border border-line-2 bg-surface-2 p-3">
          <div className="app-skeleton size-9 shrink-0 rounded-lg" />
          <div className="grid min-w-0 flex-1 gap-1.5">
            <div className="app-skeleton h-3 w-1/3 rounded" />
            <div className="app-skeleton h-2.5 w-1/5 rounded" />
          </div>
        </div>
      ))}
    </div>
  )
}

/** A tab's panel, labelled by its tab. */
export function RecordPanel({ tab, flush, children }: { tab: string; flush?: boolean; children: ReactNode }) {
  return (
    <div role="tabpanel" id={panelId(tab)} aria-labelledby={tabId(tab)} className={flush ? '' : 'p-4'}>
      {children}
    </div>
  )
}
