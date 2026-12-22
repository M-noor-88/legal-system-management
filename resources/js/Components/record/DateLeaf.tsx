import { cn } from '@/lib/utils'
import { AR_MONTHS, parseYmd } from '@/lib/format'

/**
 * A calendar leaf — month over day — for dated rows. `gold` marks the nearest
 * item, `red` one that is already late.
 */
export function DateLeaf({ date, tone = 'navy' }: { date: string; tone?: 'navy' | 'gold' | 'red' }) {
  const p = parseYmd(date)

  return (
    <span aria-hidden="true" className="inline-grid w-[42px] shrink-0 grid-rows-[auto_1fr] overflow-hidden rounded-lg border border-line bg-white text-center">
      <span className={cn(
        'text-[10px] font-extrabold leading-4',
        tone === 'gold' ? 'bg-gold-500 text-navy-900' : tone === 'red' ? 'bg-danger text-white' : 'bg-navy-800 text-white',
      )}>
        {p ? AR_MONTHS[p.m - 1] : '—'}
      </span>
      <span dir="ltr" className="text-[16px] font-extrabold leading-6 tabular-nums text-navy-900">{p?.d ?? '—'}</span>
    </span>
  )
}
