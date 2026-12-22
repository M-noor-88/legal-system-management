import type { ReactNode } from 'react'
import { Link } from '@inertiajs/react'
import { TriangleAlert } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatCount } from '@/lib/format'
import { TONE } from '@/Components/dashboard/kit'
import type { ToneKey } from '@/lib/statuses'

export interface AttentionItem {
  key: string
  tone: ToneKey
  icon: ReactNode
  /** «جلسة انقضت دون محضر» */
  kind: string
  code?: { label: string; href?: string | null }
  title: { label: string; href?: string | null }
  meta?: ReactNode
  /** The age pill — «منذ 5 أيام». */
  badge?: ReactNode
  action?: { label: string; href: string } | null
}

/**
 * «يحتاج متابعة» for ONE record — the dashboard's «بانتظار إجراء» card, scoped.
 * Renders nothing at all when there is nothing to do: an empty «all clear» card
 * on every healthy file would teach the eye to skip it.
 */
export function AttentionList({ id, title = 'يحتاج متابعة', items }: {
  id: string
  title?: string
  items: AttentionItem[]
}) {
  if (items.length === 0) return null

  return (
    <section aria-labelledby={id} className="flex min-w-0 flex-col rounded-xl border border-line bg-white shadow-card">
      <div className="flex min-h-[54px] flex-wrap items-center gap-2.5 border-b border-line-2 px-4 py-3">
        <span aria-hidden="true" className={cn('grid size-7 shrink-0 place-items-center rounded-lg', TONE.danger)}>
          <TriangleAlert className="size-4" />
        </span>
        <h2 id={id} className="text-[14.5px] font-bold text-navy-900">{title}</h2>
        <span dir="ltr" className={cn('rounded-full px-[7px] text-[11.5px] font-extrabold leading-5 tabular-nums', TONE.danger)}>{formatCount(items.length)}</span>
      </div>
      <ul>
        {items.map((it) => (
          <li key={it.key} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 border-t border-line-2 px-4 py-[11px] first:border-t-0 sm:grid-cols-[auto_minmax(0,1fr)_auto]">
            <span aria-hidden="true" className={cn('grid size-[34px] place-items-center rounded-[9px] [&>svg]:size-[17px]', TONE[it.tone])}>{it.icon}</span>
            <div className="min-w-0">
              <div className={cn('text-[11.5px] font-extrabold', it.tone === 'danger' ? 'text-danger' : 'text-muted')}>{it.kind}</div>
              <div className="flex min-w-0 items-center gap-1.5 text-[13.5px] font-bold">
                {it.code && (it.code.href
                  ? <Link href={it.code.href} dir="ltr" className="inline-block shrink-0 whitespace-nowrap rounded-[5px] border border-line bg-navy-25 px-1.5 font-mono text-[11.5px] font-semibold leading-[18px] text-navy-800 hover:border-gold-500 hover:bg-gold-50 hover:text-gold-700">{it.code.label}</Link>
                  : <span dir="ltr" className="inline-block shrink-0 whitespace-nowrap rounded-[5px] border border-line bg-navy-25 px-1.5 font-mono text-[11.5px] font-semibold leading-[18px] text-navy-800">{it.code.label}</span>)}
                {it.title.href
                  ? <Link href={it.title.href} className="truncate text-ink hover:text-navy-700 hover:underline hover:underline-offset-[3px]">{it.title.label}</Link>
                  : <span className="truncate text-ink">{it.title.label}</span>}
              </div>
              {it.meta && <div className="text-[12px] text-subtle">{it.meta}</div>}
            </div>
            <div className="col-start-2 flex items-center gap-2 sm:col-start-auto">
              {it.badge}
              {it.action && (
                <Link
                  href={it.action.href}
                  className="inline-flex h-[30px] shrink-0 items-center whitespace-nowrap rounded-lg border border-line bg-white px-2.5 text-[12.5px] font-bold text-navy-800 transition-colors hover:border-line-strong hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-500/70"
                >
                  {it.action.label}
                </Link>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
