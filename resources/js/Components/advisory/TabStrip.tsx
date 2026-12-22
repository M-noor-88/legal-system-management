import { useEffect, useState } from 'react'
import { cn } from '@/lib/utils'

export interface TabDef<K extends string> {
  key:    K
  label:  string
  icon:   React.ReactNode
  /** Rendered as a chip. `undefined` hides it; `0` is shown, because "none" is data. */
  count?: number
  /** Visible but inert, marked «قريباً». Deferred ≠ hidden. */
  soon?:  boolean
}

/**
 * The tab strip shared by the advisory record pages.
 *
 * Extracted from Advisory/Requests/Show when the company file became its second
 * consumer (a third arrives with contracts in S6). Behaviour is unchanged: the
 * active tab lives in the URL so a pasted link reproduces the screen, and tabs
 * for features that have not shipped yet stay visible but disabled rather than
 * disappearing — removing them makes the product look smaller than it is.
 */
export function useTabs<K extends string>(tabs: TabDef<K>[], fallback: K) {
  const selectable = tabs.filter((t) => !t.soon).map((t) => t.key)

  const [tab, setTab] = useState<K>(() => {
    const q = new URLSearchParams(window.location.search).get('tab') as K | null
    // Derived from the tab list, never a hardcoded whitelist: a hand-typed or
    // stale `?tab=` (including one naming a tab that is still `soon`) must land
    // somewhere real instead of rendering an empty page.
    return q && selectable.includes(q) ? q : fallback
  })

  function openTab(next: K) {
    setTab(next)
    const url = new URL(window.location.href)
    if (next === fallback) url.searchParams.delete('tab')
    else url.searchParams.set('tab', next)
    window.history.replaceState({}, '', url)
  }

  // A tab can lose its right to exist while open — e.g. the last representative
  // is deleted and the viewer loses `manage`. Falling back keeps the pane from
  // rendering against a tab that is no longer in the list.
  useEffect(() => {
    if (!selectable.includes(tab)) setTab(fallback)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tabs.length])

  return { tab, openTab }
}

export function TabStrip<K extends string>({ tabs, active, onSelect, label }: {
  tabs:     TabDef<K>[]
  active:   K
  onSelect: (key: K) => void
  /** Names the tablist for screen readers, e.g. «أقسام ملف الشركة». */
  label:    string
}) {
  return (
    <div role="tablist" aria-label={label} className="flex flex-wrap gap-1 border-b border-[#e3e8f0] bg-[#f7f9fc] p-2">
      {tabs.map((t) => {
        const on = active === t.key

        if (t.soon) {
          return (
            <span
              key={t.key}
              role="tab"
              aria-selected={false}
              aria-disabled="true"
              tabIndex={-1}
              title="تصل هذه الميزة في المرحلة القادمة"
              className="inline-flex cursor-not-allowed items-center gap-1.5 rounded-lg px-3 py-2 text-[13px] font-bold text-[#a8b0be]"
            >
              {t.icon}
              {t.label}
              <span className="rounded-full bg-[#f6edd2] px-1.5 text-[10.5px] font-bold text-[#b8902a]">قريباً</span>
            </span>
          )
        }

        return (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onSelect(t.key)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[13px] font-bold transition-colors',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1e2f54]/30',
              on ? 'bg-white text-[#1e2f54] shadow-sm' : 'text-[#5b6677] hover:bg-white/70 hover:text-[#1e2f54]',
            )}
          >
            {t.icon}
            {t.label}
            {t.count !== undefined && (
              <span dir="ltr" className={cn(
                'rounded-full px-1.5 text-[11px] font-bold tabular-nums',
                on ? 'bg-[#eef1f6] text-[#1e2f54]' : 'bg-[#e3e8f0] text-[#5b6677]',
              )}>
                {t.count}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

/**
 * Loading placeholder shaped like the table it replaces — a spinner would tell
 * the operator "something is happening", which they can already see; this tells
 * them what is coming.
 */
export function TabSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-2 p-5" aria-busy="true" aria-live="polite">
      <span className="sr-only">جارٍ التحميل…</span>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 rounded-lg border border-[#eef1f6] bg-[#fafbfd] p-3">
          <div className="size-9 shrink-0 animate-pulse rounded-full bg-[#e3e8f0]" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="h-3 w-1/3 animate-pulse rounded bg-[#e3e8f0]" />
            <div className="h-2.5 w-1/5 animate-pulse rounded bg-[#eef1f6]" />
          </div>
        </div>
      ))}
    </div>
  )
}
