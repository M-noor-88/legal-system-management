import type { ReactNode } from 'react'
import { Link, router } from '@inertiajs/react'
import { Bell, BellRing, CalendarX, Ellipsis, FileText, FolderOpen, Pencil, Scale } from 'lucide-react'
import { Code, Pill } from '@/Components/dashboard/kit'
import { PartiesLine } from '@/Components/record/PartiesLine'
import { Dropdown, MENU_ITEM_CLASS } from '@/Components/shell/Dropdown'
import { btn, ICON_ACTION } from '@/Components/ui/buttonStyles'
import { useLookup } from '@/lib/lookups'
import { hearingResultTone } from '@/lib/statuses'
import { dayPeriod, formatDayLong, formatWeekdayDay } from '@/lib/format'
import { dayChip, dayCount } from '@/lib/hearings'
import { cn } from '@/lib/utils'
import type { HearingRow } from '@/types/hearings'

/**
 * A day of the agenda: a sticky head — the day, its relative chip, its count —
 * over its sittings. An empty day says so in a line rather than vanishing:
 * «اليوم» is always on the upcoming agenda, even when nothing sits.
 */
export function AgendaDay({ date, days, count, sticky = true, children, empty }: {
  date: string
  /** Whole days from today — drives the chip. */
  days: number | null
  count: number
  sticky?: boolean
  children?: ReactNode
  /** The line an empty day shows. */
  empty?: string
}) {
  const chip = days === null ? null : dayChip(days)

  return (
    <section aria-label={formatDayLong(date)} className="border-t border-line-2 first:border-t-0">
      <div className={cn(
        'z-[2] flex items-center gap-2.5 border-b border-line-2 bg-surface-2 px-4 py-[9px]',
        sticky && 'sticky top-[60px]',
      )}>
        <span className="text-[13px] font-extrabold text-navy-900">{formatDayLong(date)}</span>
        {chip && <span className={cn('rounded-full px-2 text-[11.5px] font-extrabold leading-5', chip.className)}>{chip.label}</span>}
        <span className="ms-auto text-[12px] text-subtle">{dayCount(count)}</span>
      </div>
      {count === 0 && empty ? <p className="px-4 py-3 text-[12.5px] text-subtle">{empty}</p> : children}
    </section>
  )
}

/**
 * One sitting on the agenda — time first, then what and who, where, and what
 * it waits for: the reminder for an upcoming one, the minutes for a passed
 * one, the result for a held one. The row opens the sitting; its own links
 * (the case, the minutes) and the ⋯ menu stop the click.
 */
export function AgendaRow({ row: h, showLawyer, onCancel }: {
  row: HearingRow
  /** Off at scope `own` — every row is the viewer's own. */
  showLawyer: boolean
  onCancel: (row: HearingRow) => void
}) {
  const types = useLookup('hearing_type')
  const results = useLookup('hearing_result')
  const href = `/hearings/${h.id}`
  const stop = (e: React.MouseEvent) => e.stopPropagation()
  const cancelled = h.phase === 'cancelled'

  return (
    <div
      onClick={() => router.visit(href)}
      className={cn(
        'grid cursor-pointer grid-cols-[52px_minmax(0,1fr)] items-center gap-x-3.5 gap-y-1.5 px-4 py-3 transition-colors hover:bg-navy-25',
        'border-t border-dashed border-line-2 first:border-t-0',
        'min-[640px]:grid-cols-[60px_minmax(0,1fr)_auto] min-[1100px]:grid-cols-[70px_minmax(0,1fr)_210px_auto]',
        h.phase === 'missing' && 'bg-danger-25 shadow-[inset_-3px_0_0_var(--color-danger)]',
      )}
    >
      <div dir="ltr" className={cn('row-span-2 self-start text-center text-[17px] font-extrabold leading-[1.15] tabular-nums min-[640px]:row-span-1 min-[640px]:self-center', cancelled ? 'text-faint line-through' : 'text-navy-900')}>
        {h.time}
        <small className="block text-[11px] font-bold text-subtle no-underline">{dayPeriod(h.time)}</small>
      </div>

      <div className="col-start-2 row-start-1 min-w-0">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <Pill tone="gold" dot={false}>{types.label(h.type)}</Pill>
          {h.case && (
            <span onClick={stop}><Code href={h.can.viewCase ? `/cases/${h.case.id}` : null}>{h.case.number}</Code></span>
          )}
          {h.first && (
            <span className="whitespace-nowrap rounded-full bg-info-soft px-1.5 text-[10.5px] font-extrabold leading-[17px] text-info">أول جلسة</span>
          )}
          <Link
            href={href}
            onClick={stop}
            className={cn(
              'min-w-0 max-w-full truncate rounded text-[13.5px] font-bold text-ink hover:text-navy-700 hover:underline hover:underline-offset-[3px]',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-500/70',
              cancelled && 'text-muted line-through decoration-line-strong',
            )}
          >
            {h.case?.subject ?? 'جلسة'}
          </Link>
        </div>
        {h.case?.client && <PartiesLine className="mt-0.5" ours={h.case.client} clientRole={h.case.client_role} parties={h.case.parties} />}
        {h.result?.decision && <div className="mt-0.5 truncate text-[12px] text-ink-2">{h.result.decision}</div>}
      </div>

      <div className="col-start-2 row-start-2 min-w-0 text-[12.5px] leading-[1.45] text-ink-2 min-[1100px]:col-start-3 min-[1100px]:row-start-1">
        <span className="block truncate">{h.court ?? '—'}</span>
        {(h.division || (showLawyer && h.lawyer)) && (
          <span className="block truncate text-[11.5px] text-subtle">
            {[h.division, showLawyer ? h.lawyer?.name : null].filter(Boolean).join(' · ')}
          </span>
        )}
      </div>

      <div
        onClick={stop}
        className="col-start-2 row-start-3 flex items-center justify-start gap-1.5 min-[640px]:col-start-3 min-[640px]:row-start-1 min-[640px]:justify-end min-[1100px]:col-start-4 print:hidden"
      >
        <RowEnd row={h} resultLabel={h.result ? results.label(h.result.key) : null} resultColor={h.result ? results.options.find((o) => o.value === h.result?.key)?.color : null} />
        <RowMenu row={h} onCancel={onCancel} />
      </div>
    </div>
  )
}

/** What the sitting waits for — the far end of its row. */
function RowEnd({ row: h, resultLabel, resultColor }: { row: HearingRow; resultLabel: string | null; resultColor?: string | null }) {
  if (h.phase === 'upcoming' && h.reminder) {
    if (h.reminder.sent) {
      return (
        <span className="inline-flex items-center gap-1 whitespace-nowrap text-[11.5px] font-bold text-success">
          <BellRing className="size-[13px]" aria-hidden="true" />أُرسل التذكير
        </span>
      )
    }
    return (
      <span className="inline-flex items-center gap-1 whitespace-nowrap text-[11.5px] text-subtle">
        <Bell className="size-[13px]" aria-hidden="true" />
        {h.reminder.date ? `تذكير ${formatWeekdayDay(h.reminder.date)}` : 'بلا تذكير'}
      </span>
    )
  }

  if (h.phase === 'missing') {
    return h.can.addMinutes
      ? <Link href={`/hearings/${h.id}/minutes`} className={btn('primary', 'sm')}>تسجيل المحضر</Link>
      : <Pill tone="danger">بانتظار المحضر</Pill>
  }

  if (h.phase === 'held') {
    return resultLabel
      ? <Pill tone={hearingResultTone(h.result?.key, resultColor)}>{resultLabel}</Pill>
      : <Pill tone="success">منعقدة</Pill>
  }

  return <Pill tone="neutral">ملغاة</Pill>
}

/** ⋯ — open · the case file · reschedule · minutes · cancel, each by its own permission. */
function RowMenu({ row: h, onCancel }: { row: HearingRow; onCancel: (row: HearingRow) => void }) {
  const label = h.case ? `إجراءات جلسة ${h.case.number} · ${formatWeekdayDay(h.date)}` : `إجراءات جلسة ${formatWeekdayDay(h.date)}`

  return (
    <Dropdown
      label={label}
      trigger={<Ellipsis className="size-4" aria-hidden="true" />}
      triggerClassName={ICON_ACTION}
      panelClassName="min-w-[210px] p-1.5"
    >
      {(close) => (
        <>
          <Link role="menuitem" href={`/hearings/${h.id}`} className={MENU_ITEM_CLASS}>
            <FolderOpen className="size-4 text-subtle" aria-hidden="true" />فتح الجلسة
          </Link>
          {h.case && h.can.viewCase && (
            <Link role="menuitem" href={`/cases/${h.case.id}`} className={MENU_ITEM_CLASS}>
              <Scale className="size-4 text-subtle" aria-hidden="true" />ملف القضية
            </Link>
          )}
          {h.phase === 'upcoming' && h.can.update && (
            <Link role="menuitem" href={`/hearings/${h.id}/edit`} className={MENU_ITEM_CLASS}>
              <Pencil className="size-4 text-subtle" aria-hidden="true" />تعديل الموعد
            </Link>
          )}
          {h.phase === 'held' && h.can.editMinutes && (
            <Link role="menuitem" href={`/hearings/${h.id}/minutes`} className={MENU_ITEM_CLASS}>
              <FileText className="size-4 text-subtle" aria-hidden="true" />تعديل المحضر
            </Link>
          )}
          {h.can.cancel && (
            <>
              <div role="separator" className="mx-1 my-1.5 h-px bg-line-2" />
              <button
                type="button"
                role="menuitem"
                onClick={() => { close(); onCancel(h) }}
                className={cn(MENU_ITEM_CLASS, 'text-danger hover:bg-danger-soft hover:text-danger focus-visible:bg-danger-soft focus-visible:text-danger')}
              >
                <CalendarX className="size-4" aria-hidden="true" />إلغاء الجلسة
              </button>
            </>
          )}
        </>
      )}
    </Dropdown>
  )
}
