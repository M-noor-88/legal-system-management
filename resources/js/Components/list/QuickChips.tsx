import { cn } from '@/lib/utils'
import { formatCount } from '@/lib/format'

export interface QuickChip<K extends string> {
  key: K
  label: string
  count: number
  /** The dot's colour — a `bg-*` token utility. */
  dot: string
}

/**
 * «عرض سريع» — one-tap views, each a single condition on the same query, with
 * the number of rows it WOULD show under the other active filters. One chip at
 * a time: pressing another replaces it, pressing the active one clears it.
 */
export function QuickChips<K extends string>({ chips, active, onToggle, label = 'عرض سريع:' }: {
  chips: QuickChip<K>[]
  active: K | null
  onToggle: (key: K | null) => void
  label?: string
}) {
  if (chips.length === 0) return null

  return (
    <div role="group" aria-label={label.replace(':', '')} className="flex flex-wrap items-center gap-1.5 px-3 pb-3">
      <span aria-hidden="true" className="me-0.5 text-[12px] text-subtle">{label}</span>
      {chips.map((c) => {
        const on = c.key === active
        return (
          <button
            key={c.key}
            type="button"
            aria-pressed={on}
            onClick={() => onToggle(on ? null : c.key)}
            className={cn(
              'inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 text-[12px] font-semibold transition-colors',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-500/70 focus-visible:ring-offset-1',
              on ? 'border-navy-800 bg-navy-800 text-white' : 'border-line bg-white text-ink-2 hover:border-line-strong',
            )}
          >
            <span aria-hidden="true" className={cn('size-[7px] rounded-full', on ? 'bg-white' : c.dot)} />
            {c.label}
            <b dir="ltr" className="tabular-nums">{formatCount(c.count)}</b>
          </button>
        )
      })}
    </div>
  )
}
