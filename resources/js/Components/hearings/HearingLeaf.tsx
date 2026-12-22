import { cn } from '@/lib/utils'
import { AR_DAYS, AR_MONTHS, parseYmd } from '@/lib/format'
import type { HearingPhase } from '@/lib/statuses'

export type LeafTone = 'gold' | 'red' | 'grey' | 'navy'

/** The leaf's band follows the sitting: gold ahead, red overdue, grey held or cancelled. */
export function leafTone(phase: HearingPhase | null | undefined): LeafTone {
  if (phase === 'upcoming') return 'gold'
  if (phase === 'missing') return 'red'
  if (phase === 'held' || phase === 'cancelled') return 'grey'
  return 'navy'
}

const BAND: Record<LeafTone, string> = {
  gold: 'bg-gold-500 text-navy-900',
  red:  'bg-danger text-white',
  grey: 'bg-faint text-white',
  navy: 'bg-navy-800 text-white',
}

/**
 * The large calendar leaf on a hearing sheet and in the form's summary: month
 * and year on a band coloured by the sitting's phase, then the day, the
 * weekday and the time. Time comes first on every hearing screen.
 */
export function HearingLeaf({ date, time, tone, size = 'lg', showYear = true }: {
  date: string
  time?: string | null
  tone: LeafTone
  size?: 'lg' | 'md'
  showYear?: boolean
}) {
  const p = parseYmd(date)
  const label = p ? `${AR_DAYS[p.weekday]} ${p.d} ${AR_MONTHS[p.m - 1]} ${p.y}${time ? ` الساعة ${time}` : ''}` : undefined

  return (
    <div
      role="img"
      aria-label={label}
      className={cn(
        'shrink-0 overflow-hidden rounded-xl border border-line bg-white text-center shadow-card',
        size === 'lg' ? 'w-24' : 'w-[76px]',
      )}
    >
      <div className={cn('text-[12px] font-extrabold leading-6', BAND[tone])}>
        {p ? (showYear ? `${AR_MONTHS[p.m - 1]} ${p.y}` : AR_MONTHS[p.m - 1]) : '—'}
      </div>
      <div dir="ltr" className={cn('pt-1 font-extrabold leading-[1.15] tabular-nums text-navy-900', size === 'lg' ? 'text-[34px]' : 'text-[26px]')}>
        {p?.d ?? '—'}
      </div>
      <div className="pb-1 text-[12px] font-bold text-muted">{p ? AR_DAYS[p.weekday] : ''}</div>
      {time && (
        <div dir="ltr" className="border-t border-dashed border-line text-[15px] font-extrabold leading-7 tabular-nums text-navy-900">{time}</div>
      )}
    </div>
  )
}
