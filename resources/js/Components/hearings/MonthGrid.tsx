import { Link } from '@inertiajs/react'
import { cn } from '@/lib/utils'
import { AR_DAYS, formatDayLong, isWeekend, parseYmd } from '@/lib/format'
import { dayCount, daysBetweenInclusive, groupByDay } from '@/lib/hearings'
import type { HearingPhase } from '@/lib/statuses'
import type { HearingRow } from '@/types/hearings'

/** A day shows this many sittings, then «+N أخرى». */
export const MONTH_CELL_SHOWN = 3

const EVENT: Record<HearingPhase, string> = {
  upcoming:  'border-navy-700 bg-navy-25 text-navy-800 hover:bg-navy-50',
  missing:   'border-danger bg-danger-soft text-danger hover:bg-danger-soft',
  held:      'border-line-strong bg-canvas text-muted hover:bg-line-2',
  cancelled: 'border-line bg-white text-faint line-through hover:bg-surface-2',
}

/** The legend's swatches, in the order the grid colours them. */
export const MONTH_LEGEND: { phase: HearingPhase; label: string; swatch: string }[] = [
  { phase: 'upcoming',  label: 'قادمة',          swatch: 'bg-navy-700' },
  { phase: 'missing',   label: 'بانتظار المحضر', swatch: 'bg-danger' },
  { phase: 'held',      label: 'منعقدة',         swatch: 'bg-line-strong' },
  { phase: 'cancelled', label: 'ملغاة',          swatch: 'bg-line' },
]

/**
 * A Gregorian month, Sunday first, the weekend hatched. Every sitting is a
 * link to its sheet, coloured by its phase; a cancelled one is struck through
 * rather than dropped; past three a day, «+N أخرى» opens the whole day (LIT-06).
 */
export function MonthGrid({ start, end, month, rows, today, onOpenDay }: {
  /** The Sunday before the 1st … the Saturday after the last. */
  start: string
  end: string
  month: number
  rows: HearingRow[]
  today: string
  onOpenDay: (date: string) => void
}) {
  const byDay = groupByDay(rows)

  return (
    <div role="table" aria-label="جلسات الشهر" className="grid grid-cols-7 border-t border-line-2">
      <div role="row" className="contents">
        {AR_DAYS.map((d) => (
          <div key={d} role="columnheader" className="border-b border-line-2 bg-surface-2 px-1.5 py-2 text-center text-[11.5px] font-extrabold text-muted">
            {d}
          </div>
        ))}
      </div>
      {weeks(daysBetweenInclusive(start, end)).map((week) => (
        <div key={week[0]} role="row" className="contents">
          {week.map((date, i) => {
            const p = parseYmd(date)
            const out = p?.m !== month
            const items = byDay.get(date) ?? []
            const more = items.length - MONTH_CELL_SHOWN
            return (
              <div
                key={date}
                role="cell"
                aria-label={items.length ? `${formatDayLong(date)} — ${dayCount(items.length)}` : undefined}
                className={cn(
                  'flex min-h-[74px] min-w-0 flex-col gap-[3px] border-b border-line-2 p-1.5 min-[900px]:min-h-[112px]',
                  i > 0 && 'border-s border-line-2',
                  out ? 'bg-surface-2' : isWeekend(date) ? 'weekend-hatch' : 'bg-white',
                )}
              >
                <span
                  dir="ltr"
                  className={cn(
                    'grid size-[26px] place-items-center rounded-full text-[12.5px] font-extrabold tabular-nums',
                    date === today ? 'bg-navy-800 text-white' : out ? 'text-disabled' : 'text-ink-2',
                  )}
                >
                  {p?.d}
                </span>
                {items.slice(0, MONTH_CELL_SHOWN).map((h) => (
                  <Link
                    key={h.id}
                    href={`/hearings/${h.id}`}
                    title={h.case?.subject}
                    className={cn(
                      'flex min-w-0 items-center gap-[5px] rounded-md border-s-[3px] px-1.5 text-start text-[11.5px] font-bold leading-[18px] transition-colors',
                      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-500/70',
                      EVENT[h.phase],
                    )}
                  >
                    <span dir="ltr" className="shrink-0 font-semibold tabular-nums opacity-80">{h.time}</span>
                    <span dir="ltr" className="min-w-0 truncate font-mono max-[899px]:hidden">{h.case?.number ?? ''}</span>
                  </Link>
                ))}
                {more > 0 && (
                  <button
                    type="button"
                    onClick={() => onOpenDay(date)}
                    className="rounded px-1.5 text-start text-[11.5px] font-extrabold text-navy-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-500/70"
                  >
                    <span dir="ltr">+{more}</span> أخرى
                  </button>
                )}
              </div>
            )
          })}
        </div>
      ))}
    </div>
  )
}

function weeks(days: string[]): string[][] {
  const out: string[][] = []
  for (let i = 0; i < days.length; i += 7) out.push(days.slice(i, i + 7))
  return out
}
