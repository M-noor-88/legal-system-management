import { ChevronLeft, ChevronRight, ClipboardList, Gavel } from 'lucide-react'
import { cn } from '@/lib/utils'
import { AR_DAYS, formatDayLong, isWeekend, parseYmd, weekLabel } from '@/lib/format'

export interface WeekStripDay {
  /** `YYYY-MM-DD` */
  date: string
  hearings: number
  /** Omitted where the strip shows no tasks (the hearings schedule). */
  tasks?: number
  /** Something on the day is late — the hearing count reads red. */
  lateHearings?: boolean
  /** …or the task count does. */
  lateTasks?: boolean
}

/**
 * «الأسبوع القضائي» — Sunday to Saturday as seven day buttons: the court days
 * full width, the weekend narrower and hatched, today underlined in gold, the
 * chosen day filled navy. Shared by the dashboard's docket card and the
 * hearings schedule's week view, so the week reads the same on both.
 */
export function WeekStrip({ days, today, selected, onSelect, label = 'أيام الأسبوع' }: {
  days: WeekStripDay[]
  /** `YYYY-MM-DD`, office time. */
  today: string
  selected: string
  onSelect: (date: string) => void
  label?: string
}) {
  return (
    <div role="group" aria-label={label} className="grid grid-cols-[repeat(5,minmax(56px,1fr))_repeat(2,minmax(42px,0.6fr))] gap-1.5 overflow-x-auto px-4 py-3">
      {days.map((d) => {
        const p = parseYmd(d.date)
        const isToday = d.date === today
        const pressed = d.date === selected
        const weekend = isWeekend(d.date)
        const tasks = d.tasks ?? 0
        const name = `${formatDayLong(d.date)} — جلسات ${d.hearings}${d.tasks !== undefined ? `، مهام ${tasks}` : ''}`
        return (
          <button
            key={d.date}
            type="button"
            aria-pressed={pressed}
            aria-label={name}
            onClick={() => onSelect(d.date)}
            className={cn(
              'flex min-h-[74px] flex-col items-center gap-px rounded-[10px] border px-1 pb-1.5 pt-2 transition-colors',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-500/70 focus-visible:ring-offset-1',
              pressed
                ? 'border-navy-800 bg-navy-800 text-white'
                : cn('border-line text-navy-900 hover:border-line-strong hover:bg-navy-25', weekend ? 'weekend-hatch' : 'bg-white'),
              isToday && 'shadow-[inset_0_-3px_0_var(--color-gold-500)]',
              isToday && !pressed && 'border-gold-500',
            )}
          >
            <span className={cn('text-[11.5px] font-semibold', pressed ? 'text-white/85' : isToday ? 'text-gold-700' : 'text-muted')}>
              {isToday ? 'اليوم' : p ? AR_DAYS[p.weekday] : ''}
            </span>
            <span dir="ltr" className={cn('font-extrabold leading-tight tabular-nums', weekend ? 'text-[15px]' : 'text-[19px]')}>{p?.d}</span>
            <span className={cn('flex min-h-4 items-center gap-1.5 text-[11px] font-bold', pressed ? 'text-white' : 'text-subtle')}>
              {d.hearings > 0 && (
                <span className={cn('inline-flex items-center gap-0.5', d.lateHearings ? (pressed ? 'text-[#ffc9c9]' : 'text-danger') : !pressed && 'text-navy-700')}>
                  <Gavel className="size-3" aria-hidden="true" /><span dir="ltr">{d.hearings}</span>
                </span>
              )}
              {tasks > 0 && (
                <span className={cn('inline-flex items-center gap-0.5', d.lateTasks && (pressed ? 'text-[#ffc9c9]' : 'text-danger'))}>
                  <ClipboardList className="size-3" aria-hidden="true" /><span dir="ltr">{tasks}</span>
                </span>
              )}
              {d.hearings === 0 && tasks === 0 && '—'}
            </span>
          </button>
        )
      })}
    </div>
  )
}

const NAV_BUTTON =
  'grid size-[30px] place-items-center rounded-lg text-muted transition-colors hover:bg-navy-50 hover:text-navy-800 ' +
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-500/70'

/** ‹ «11 – 17 أكتوبر 2026» › — paging weeks; the label is announced as it changes. */
export function WeekNav({ start, end, onPrev, onNext, onThisWeek }: {
  start: string
  end: string
  onPrev: () => void
  onNext: () => void
  /** «هذا الأسبوع» — omitted (null) while the current week is shown. */
  onThisWeek?: (() => void) | null
}) {
  return (
    <>
      <div className="flex items-center gap-1">
        <button type="button" onClick={onPrev} aria-label="الأسبوع السابق" className={NAV_BUTTON}>
          <ChevronRight className="size-4" aria-hidden="true" />
        </button>
        <span aria-live="polite" className="min-w-[132px] text-center text-[12.5px] font-bold text-ink-2">
          {weekLabel(start, end)}
        </span>
        <button type="button" onClick={onNext} aria-label="الأسبوع التالي" className={NAV_BUTTON}>
          <ChevronLeft className="size-4" aria-hidden="true" />
        </button>
      </div>
      {onThisWeek && (
        <button
          type="button"
          onClick={onThisWeek}
          className="inline-flex h-[30px] items-center rounded-lg border border-line bg-white px-2.5 text-[12.5px] font-semibold text-navy-800 transition-colors hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-500/70"
        >
          هذا الأسبوع
        </button>
      )}
    </>
  )
}
