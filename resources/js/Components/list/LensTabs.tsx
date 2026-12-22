import { useRef, type KeyboardEvent, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { formatCount } from '@/lib/format'

export interface LensTab<K extends string> {
  key: K
  label: string
  icon?: ReactNode
  /** `undefined` hides the chip; `0` is shown, because «none» is data. */
  count?: number
  /** A count that means trouble reads red. */
  danger?: boolean
  /** Shown but not applied to what is on screen (the hearings calendar views). */
  dimmed?: boolean
}

/**
 * The lens tabs on top of a list card — «الكل · الشركات · الأفراد» — each with
 * its honest count. Arrow keys move along the row (Left is «next» in RTL).
 */
export function LensTabs<K extends string>({ tabs, active, onSelect, label, end, hideCounts }: {
  tabs: LensTab<K>[]
  active: K
  onSelect: (key: K) => void
  /** Names the tablist for screen readers, e.g. «نوع العميل». */
  label: string
  /** Trailing content at the far end of the row. */
  end?: ReactNode
  /** An empty office has nothing to count — the chips would only read «0». */
  hideCounts?: boolean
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
    <div className="flex items-end gap-0.5 overflow-x-auto border-b border-line-2 px-3">
      <div role="tablist" aria-label={label} className="flex items-end gap-0.5">
        {tabs.map((t, i) => {
          const on = t.key === active
          return (
            <button
              key={t.key}
              ref={(el) => { refs.current[i] = el }}
              type="button"
              role="tab"
              aria-selected={on}
              tabIndex={on ? 0 : -1}
              onClick={() => onSelect(t.key)}
              onKeyDown={(e) => onKeyDown(e, i)}
              className={cn(
                '-mb-px inline-flex h-11 items-center gap-[7px] whitespace-nowrap border-b-2 px-3 text-[13px] transition-colors',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-gold-500/70',
                on ? 'border-gold-500 font-extrabold text-navy-900' : 'border-transparent font-semibold text-muted hover:text-navy-800',
                t.dimmed && 'opacity-45 hover:opacity-100',
              )}
            >
              {t.icon}
              {t.label}
              {t.count !== undefined && !hideCounts && (
                <span
                  dir="ltr"
                  className={cn(
                    'rounded-full px-[7px] text-[11px] font-bold leading-[19px] tabular-nums',
                    t.danger ? 'bg-danger-soft text-danger' : on ? 'bg-navy-800 text-white' : 'bg-line-2 text-ink-2',
                  )}
                >
                  {formatCount(t.count)}
                </span>
              )}
            </button>
          )
        })}
      </div>
      {end && <div className="ms-auto flex items-center gap-2 py-1.5">{end}</div>}
    </div>
  )
}
