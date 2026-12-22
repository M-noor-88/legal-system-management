import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export interface TimelineItem {
  key: string
  /**
   * `next` the coming event (gold) · `done` a held sitting · `miss` one that
   * passed without minutes · `event` a note, task or document · `off` the
   * record's own birth (dashed).
   */
  state: 'next' | 'done' | 'miss' | 'event' | 'off'
  icon: ReactNode
  date: ReactNode
  what: ReactNode
  badge?: ReactNode
  link?: ReactNode
  /** A one-line note under the head. */
  sub?: ReactNode
  /** Labelled rows in a panel — the minutes of a sitting. */
  rows?: { k: string; v: ReactNode; strong?: boolean }[]
}

const DOT: Record<TimelineItem['state'], string> = {
  next:  'border-gold-500 bg-gold-50 text-gold-700',
  done:  'border-navy-100 bg-white text-navy-700',
  miss:  'border-danger bg-danger-soft text-danger',
  event: 'border-line bg-white text-muted',
  off:   'border-dashed border-navy-100 bg-white text-navy-700',
}

/** The record told event by event, newest first, on one vertical rule. */
export function Timeline({ items, label }: { items: TimelineItem[]; label: string }) {
  return (
    <ol aria-label={label} className="relative px-4 pb-2 pt-1">
      <span aria-hidden="true" className="absolute bottom-[22px] start-[31px] top-[18px] w-0.5 bg-line-2" />
      {items.map((it) => (
        <li key={it.key} className="relative grid grid-cols-[32px_minmax(0,1fr)] gap-3 py-2.5">
          <span aria-hidden="true" className={cn('relative z-[1] grid size-8 place-items-center rounded-full border-2 [&>svg]:size-[15px]', DOT[it.state])}>
            {it.icon}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
              <span className="text-[13px] font-extrabold text-navy-900">{it.date}</span>
              <span className="text-[13px] font-bold text-ink-2">{it.what}</span>
              {it.badge}
              {it.link && <span className="ms-auto">{it.link}</span>}
            </div>
            {it.sub && <div className="mt-0.5 text-[12px] text-subtle">{it.sub}</div>}
            {it.rows && it.rows.length > 0 && (
              <dl className="mt-1.5 grid gap-1.5 rounded-[10px] border border-line-2 bg-surface-2 px-3 py-2.5">
                {it.rows.map((r) => (
                  <div key={r.k} className="grid grid-cols-1 gap-0 text-[12.5px] leading-[1.8] sm:grid-cols-[96px_minmax(0,1fr)] sm:gap-2">
                    <dt className="font-bold text-muted">{r.k}</dt>
                    <dd className={cn('text-ink', r.strong && 'font-bold')}>{r.v}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        </li>
      ))}
    </ol>
  )
}
