import { useEffect, useMemo, useState } from 'react'
import { Head, Link } from '@inertiajs/react'
import {
  CalendarDays, CalendarPlus, CalendarRange, ChevronLeft, ChevronRight, FileText, Gavel, List, Printer, Search,
  TriangleAlert, User as UserIcon, X,
} from 'lucide-react'
import AppLayout from '@/Layouts/AppLayout'
import { LensTabs, type LensTab } from '@/Components/list/LensTabs'
import { FilterSelect, ListToolbar, SearchInput } from '@/Components/list/ListToolbar'
import { ListEmpty, PageHead } from '@/Components/list/PageHead'
import { useListQuery } from '@/Components/list/useListQuery'
import { WeekNav, WeekStrip } from '@/Components/calendar/WeekStrip'
import { AgendaDay, AgendaRow } from '@/Components/hearings/Agenda'
import { MONTH_LEGEND, MonthGrid } from '@/Components/hearings/MonthGrid'
import { CancelHearingDialog } from '@/Components/hearings/CancelHearingDialog'
import { Code } from '@/Components/dashboard/kit'
import { Pager } from '@/Components/ui/DataTable'
import { btn } from '@/Components/ui/buttonStyles'
import { usePermissions } from '@/lib/permissions'
import { useLookup } from '@/lib/lookups'
import { addDaysYmd, countNoun, formatDayLong, formatWeekdayDay, isWeekend, parseYmd } from '@/lib/format'
import { HEARINGS, UPCOMING, daysBetweenInclusive, groupByDay, monthTitle, shiftMonth, weekStartOf } from '@/lib/hearings'
import { cn } from '@/lib/utils'
import type { PaginatedData } from '@/types/models'
import type { PageProps } from '@/types/inertia'
import type {
  CalendarWindow, HearingFilters, HearingRow, HearingTab, HearingView, MissedBand, ScheduleSummary,
} from '@/types/hearings'

interface Props extends PageProps {
  filters: HearingFilters
  /** The list view's page — null in the week and month views. */
  hearings: PaginatedData<HearingRow> | null
  /** The week or month window — null in the list view. */
  calendar: CalendarWindow | null
  counts: Record<HearingTab, number>
  /** The red band over «القادمة» — list view, upcoming tab only. */
  missed: MissedBand | null
  summary: ScheduleSummary
  access: { own: boolean }
  /** `YYYY-MM-DD HH:mm`, office time. */
  now: string
  lawyers: { id: string; name: string }[]
  cities: string[]
  perPageOptions: number[]
}

const TAB_LABEL: Record<HearingTab, string> = {
  upcoming: 'القادمة', missing: 'بانتظار المحضر', held: 'المنعقدة', cancelled: 'الملغاة', all: 'الكل',
}

const VIEWS: { key: HearingView; label: string; icon: React.ReactNode }[] = [
  { key: 'list', label: 'قائمة', icon: <List className="size-3.5" aria-hidden="true" /> },
  { key: 'week', label: 'أسبوع', icon: <CalendarRange className="size-3.5" aria-hidden="true" /> },
  { key: 'month', label: 'شهر', icon: <CalendarDays className="size-3.5" aria-hidden="true" /> },
]

type Period = 'default' | 'week' | 'month' | 'custom'

export default function HearingsIndex({
  filters, hearings, calendar, counts, missed, summary, access, now, lawyers, cities, perPageOptions,
}: Props) {
  const { can } = usePermissions()
  const types = useLookup('hearing_type')
  const today = now.slice(0, 10)
  const [cancelling, setCancelling] = useState<HearingRow | null>(null)
  const { apply, clear, fetching } = useListQuery('/hearings', filters, {
    only: ['hearings', 'calendar', 'counts', 'missed', 'filters'],
    defaults: { tab: 'upcoming', view: 'list', per_page: 25 },
  })

  const officeEmpty = summary.total === 0
  const mine = filters.mine === '1'
  const view = filters.view
  const filtered = Boolean(filters.search || filters.type || filters.lawyer_id || filters.city || filters.from || filters.to || mine)

  const tabs: LensTab<HearingTab>[] = (Object.keys(TAB_LABEL) as HearingTab[]).map((key) => ({
    key,
    label: TAB_LABEL[key],
    count: counts[key],
    danger: key === 'missing' && counts.missing > 0,
    // The week and the month show every phase — the tab is not what they filter by.
    dimmed: view !== 'list' && key !== filters.tab,
  }))

  const clearAll = () => clear({ tab: filters.tab, view: filters.view, per_page: filters.per_page, week: filters.week, month: filters.month, year: filters.year })

  const schedule = can('hearings.create') && (
    <Link href="/hearings/create" className={btn('primary')}>
      <CalendarPlus aria-hidden="true" />جدولة جلسة
    </Link>
  )

  return (
    <AppLayout>
      <Head title="الجلسات" />

      <div className="px-4 pb-12 pt-4 sm:px-6 sm:pb-14 sm:pt-[22px]">
        <PageHead
          icon={<Gavel />}
          title="الجلسات"
          sub={officeEmpty
            ? 'لا جلسات مجدولة. الجلسة تُجدوَل من ملف قضية مفتوحة أو من هنا.'
            : <Sentence summary={summary} />}
          actions={(
            <div className="flex flex-wrap items-center gap-2 print:hidden">
              <button type="button" onClick={() => window.print()} className={btn('ghost')}>
                <Printer aria-hidden="true" />طباعة الجدول
              </button>
              {schedule}
            </div>
          )}
        />

        <section aria-label="جدول الجلسات" className="flex min-w-0 flex-col rounded-xl border border-line bg-white shadow-card">
          <LensTabs
            label="حالة الجلسة"
            active={filters.tab}
            // From the week or the month, a tab opens the list on it.
            onSelect={(k) => apply({ tab: k, view: view === 'list' ? filters.view : 'list' })}
            hideCounts={officeEmpty}
            tabs={tabs}
            // At the end of the tab row on a desk; on a phone that row scrolls,
            // so the same controls move to their own row under it.
            end={!officeEmpty && (
              <ViewControls className="hidden min-[761px]:flex" view={view} mine={mine} showMine={!access.own} apply={apply} />
            )}
          />
          {!officeEmpty && (
            <ViewControls className="flex border-b border-line-2 px-3 py-2 min-[761px]:hidden" view={view} mine={mine} showMine={!access.own} apply={apply} />
          )}

          {officeEmpty ? (
            <ListEmpty icon={<CalendarDays />} title="لا جلسات مجدولة" actions={can('hearings.create') && (
              <Link href="/hearings/create" className={btn('primary', 'sm')}><CalendarPlus aria-hidden="true" />جدولة جلسة</Link>
            )}>
              تُجدوَل الجلسة على قضية مفتوحة، فيُذكَّر المحامي قبل موعدها ويظهر في الأسبوع القضائي على لوحة التحكم.
            </ListEmpty>
          ) : (
            <>
              <ListToolbar className="print:hidden">
                <SearchInput
                  value={filters.search}
                  onSearch={(term) => apply({ search: term })}
                  label="البحث في الجلسات"
                  placeholder="رقم القضية، الموضوع، العميل أو الخصم…"
                />
                <FilterSelect label="نوع الجلسة" value={filters.type ?? ''} onChange={(v) => apply({ type: v })}>
                  <option value="">كل الأنواع</option>
                  {types.options.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                </FilterSelect>
                {!access.own && (
                  <FilterSelect label="المحامي" value={filters.lawyer_id ?? ''} onChange={(v) => apply({ lawyer_id: v, mine: null })}>
                    <option value="">كل المحامين</option>
                    {lawyers.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                  </FilterSelect>
                )}
                <FilterSelect label="المدينة" value={filters.city ?? ''} onChange={(v) => apply({ city: v })}>
                  <option value="">كل المدن</option>
                  {cities.map((c) => <option key={c} value={c}>{c}</option>)}
                </FilterSelect>
                {view === 'list' && <PeriodFilter filters={filters} today={today} apply={apply} />}
              </ListToolbar>

              <div aria-busy={fetching} className={cn('transition-opacity duration-150', fetching && 'opacity-50')}>
                {view === 'list' && hearings && (
                  <ListView
                    page={hearings}
                    filters={filters}
                    missed={missed}
                    today={today}
                    showLawyer={!access.own}
                    filtered={filtered}
                    onClear={clearAll}
                    onCancel={setCancelling}
                    perPageOptions={perPageOptions}
                    onPerPage={(n) => apply({ per_page: n })}
                  />
                )}
                {view === 'week' && calendar && (
                  <WeekView
                    calendar={calendar}
                    focus={filters.week}
                    today={today}
                    showLawyer={!access.own}
                    onCancel={setCancelling}
                    onWeek={(week) => apply({ week })}
                  />
                )}
                {view === 'month' && calendar && (
                  <MonthView
                    calendar={calendar}
                    today={today}
                    onMonth={(month, year) => apply({ month, year })}
                    onOpenDay={(date) => apply({ view: 'week', week: date })}
                  />
                )}
              </div>
            </>
          )}
        </section>
      </div>

      <CancelHearingDialog hearing={cancelling} onClose={() => setCancelling(null)} />
    </AppLayout>
  )
}

/** «قائمة · أسبوع · شهر» and «جلساتي». */
function ViewControls({ className, view, mine, showMine, apply }: {
  className: string
  view: HearingView
  mine: boolean
  showMine: boolean
  apply: (next: Partial<HearingFilters>) => void
}) {
  return (
    <div className={cn('flex-wrap items-center gap-2 print:hidden', className)}>
      <div role="group" aria-label="طريقة العرض" className="inline-flex gap-0.5 rounded-[9px] border border-line bg-surface-2 p-[3px]">
        {VIEWS.map((v) => (
          <button
            key={v.key}
            type="button"
            aria-pressed={view === v.key}
            onClick={() => apply({ view: v.key })}
            className={cn(
              'inline-flex h-7 items-center gap-[5px] rounded-md px-2.5 text-[12.5px] font-bold transition-colors',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-500/70',
              view === v.key ? 'bg-white text-navy-900 shadow-[0_1px_3px_rgba(22,35,63,0.12)]' : 'text-muted hover:text-navy-800',
            )}
          >
            {v.icon}{v.label}
          </button>
        ))}
      </div>
      {showMine && (
        <button
          type="button"
          aria-pressed={mine}
          onClick={() => apply({ mine: mine ? null : '1', lawyer_id: null })}
          className={cn(
            'inline-flex h-[30px] items-center gap-1.5 rounded-lg border px-[11px] text-[12.5px] font-bold transition-colors',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-500/70',
            mine ? 'border-gold-200 bg-gold-50 text-gold-700' : 'border-line bg-white text-muted hover:border-line-strong hover:text-navy-800',
          )}
        >
          <UserIcon className="size-3.5" aria-hidden="true" />جلساتي
        </button>
      )}
    </div>
  )
}

/**
 * «7 جلسات قادمة خلال 30 يوماً — غداً جلسة واحدة الساعة 09:30 · لا جلسات اليوم
 * · جلسة واحدة انقضت دون محضر» — and, at scope `own`, the viewer's own week.
 */
function Sentence({ summary: s }: { summary: ScheduleSummary }) {
  const upcoming = s.upcoming === 0 ? 'لا جلسات قادمة' : countNoun(s.upcoming, UPCOMING)
  const missedVerb = s.missed === 2 ? ' انقضتا دون محضر' : ' انقضت دون محضر'

  if (s.own) {
    return (
      <>
        <b>{upcoming}</b> لك خلال {s.horizon} يوماً
        {s.next && (
          <> — أقربها <b>{formatWeekdayDay(s.next.date)} <span dir="ltr">{s.next.time}</span></b>{s.next.city && ` في ${s.next.city}`}</>
        )}
        {s.missed > 0 && <> · <b className="!text-danger">{countNoun(s.missed, HEARINGS)}</b> بانتظار محضرك</>}
      </>
    )
  }

  const day = (when: string, d: ScheduleSummary['today']) => (
    <>
      <b>{when} {countNoun(d.count, HEARINGS)}</b>
      {d.first && <> {d.count === 1 ? 'الساعة' : d.count === 2 ? 'أولاهما الساعة' : 'أولاها الساعة'} <span dir="ltr">{d.first}</span></>}
    </>
  )

  return (
    <>
      <b>{upcoming}</b> خلال {s.horizon} يوماً
      {' — '}
      {s.tomorrow.count > 0 && <>{day('غداً', s.tomorrow)} · </>}
      {s.today.count > 0 ? day('اليوم', s.today) : 'لا جلسات اليوم'}
      {s.missed > 0 && <> · <b className="!text-danger">{countNoun(s.missed, HEARINGS)}</b>{missedVerb}</>}
    </>
  )
}

/**
 * «الفترة»: the tab's own window (thirty days ahead for «القادمة», everything
 * for the others), this week, this month, or a range of the viewer's choosing.
 * Every option is a `from`/`to` pair in the URL.
 */
function PeriodFilter({ filters, today, apply }: {
  filters: HearingFilters
  today: string
  apply: (next: Partial<HearingFilters>) => void
}) {
  const weekFrom = weekStartOf(today)
  const weekTo = addDaysYmd(weekFrom, 6)
  const p = parseYmd(today)
  const monthFrom = p ? `${today.slice(0, 7)}-01` : today
  const monthTo = p ? addDaysYmd(shiftMonthFirst(today), -1) : today

  const current: Period = !filters.from && !filters.to ? 'default'
    : filters.from === weekFrom && filters.to === weekTo ? 'week'
      : filters.from === monthFrom && filters.to === monthTo ? 'month'
        : 'custom'
  const [custom, setCustom] = useState(current === 'custom')
  const [range, setRange] = useState({ from: filters.from ?? today, to: filters.to ?? addDaysYmd(today, 30) })

  useEffect(() => {
    if (current !== 'custom') setCustom(false)
  }, [current])

  const pick = (v: string) => {
    if (v === 'default') { setCustom(false); apply({ from: null, to: null }) }
    else if (v === 'week') { setCustom(false); apply({ from: weekFrom, to: weekTo }) }
    else if (v === 'month') { setCustom(false); apply({ from: monthFrom, to: monthTo }) }
    else setCustom(true)
  }

  const dateInput = 'h-[38px] rounded-[9px] border border-line bg-white px-2.5 text-[13px] tabular-nums text-ink focus:border-navy-700 focus:outline-none focus:ring-[3px] focus:ring-navy-800/12'

  return (
    <>
      <FilterSelect label="الفترة" value={custom ? 'custom' : current} onChange={pick}>
        <option value="default">{filters.tab === 'upcoming' ? 'من اليوم — 30 يوماً' : 'كل التواريخ'}</option>
        <option value="week">هذا الأسبوع</option>
        <option value="month">هذا الشهر</option>
        <option value="custom">فترة مخصّصة…</option>
      </FilterSelect>
      {custom && (
        <span className="inline-flex flex-wrap items-center gap-1.5 text-[12.5px] text-muted">
          <label className="inline-flex items-center gap-1.5">من
            <input type="date" dir="ltr" value={range.from} onChange={(e) => setRange((r) => ({ ...r, from: e.target.value }))} className={dateInput} />
          </label>
          <label className="inline-flex items-center gap-1.5">إلى
            <input type="date" dir="ltr" value={range.to} onChange={(e) => setRange((r) => ({ ...r, to: e.target.value }))} className={dateInput} />
          </label>
          <button type="button" onClick={() => apply({ from: range.from || null, to: range.to || null })} className={btn('ghost', 'sm')}>تطبيق</button>
        </span>
      )}
    </>
  )
}

/** The first day of the month after `date`'s. */
function shiftMonthFirst(date: string): string {
  const next = shiftMonth(Number(date.slice(5, 7)), Number(date.slice(0, 4)), 1)
  return `${next.year}-${String(next.month).padStart(2, '0')}-01`
}

/** The agenda: the missing-minutes band, then the sittings grouped by day. */
function ListView({ page, filters, missed, today, showLawyer, filtered, onClear, onCancel, perPageOptions, onPerPage }: {
  page: PaginatedData<HearingRow>
  filters: HearingFilters
  missed: MissedBand | null
  today: string
  showLawyer: boolean
  filtered: boolean
  onClear: () => void
  onCancel: (row: HearingRow) => void
  perPageOptions: number[]
  onPerPage: (n: number) => void
}) {
  const upcoming = filters.tab === 'upcoming'

  const days = useMemo(() => {
    const groups = groupByDay(page.data)
    // «اليوم» is always on the upcoming agenda — even empty, it is the anchor.
    const todayInRange = (!filters.from || filters.from <= today) && (!filters.to || filters.to >= today)
    if (upcoming && page.current_page === 1 && todayInRange && !groups.has(today)) {
      return new Map<string, HearingRow[]>([[today, []], ...groups])
    }
    return groups
  }, [page.data, page.current_page, upcoming, filters.from, filters.to, today])

  const daysFrom = (date: string) => Math.round((Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10)) - Date.UTC(+today.slice(0, 4), +today.slice(5, 7) - 1, +today.slice(8, 10))) / 86_400_000)

  return (
    <>
      {upcoming && missed && missed.total > 0 && <MissedBandView band={missed} />}

      {page.data.length === 0 && !(upcoming && days.size > 0) ? (
        <ListEmpty
          icon={filtered ? <Search /> : <CalendarDays />}
          title="لا جلسات هنا"
          actions={filtered && (
            <button type="button" onClick={onClear} className={btn('ghost', 'sm')}>
              <X aria-hidden="true" />مسح كل عوامل التصفية
            </button>
          )}
        >
          {filtered
            ? 'البحث يشمل رقم القضية وموضوعها واسم العميل وأسماء الأطراف. جرّب توسيعه أو مسح عوامل التصفية.'
            : upcoming ? 'لا جلسات مجدولة خلال الثلاثين يوماً القادمة.' : 'لا جلسات في هذا التصنيف.'}
        </ListEmpty>
      ) : (
        <div className="border-t border-line-2">
          {[...days.entries()].map(([date, rows]) => (
            <AgendaDay key={date} date={date} days={daysFrom(date)} count={rows.length} empty="لا جلسات اليوم.">
              {rows.map((h) => <AgendaRow key={h.id} row={h} showLawyer={showLawyer} onCancel={onCancel} />)}
            </AgendaDay>
          ))}
        </div>
      )}

      {page.data.length > 0 && (
        <div className="print:hidden">
          <Pager page={page} unitLabel="جلسة" perPageOptions={perPageOptions} onPerPage={onPerPage} />
        </div>
      )}
    </>
  )
}

/** The red band pinned above «القادمة»: sittings that passed without minutes. */
function MissedBandView({ band }: { band: MissedBand }) {
  const more = band.total - band.items.length

  return (
    <div role="region" aria-label="جلسات انقضت دون محضر" className="m-3 grid gap-2.5 rounded-[10px] border border-danger-line bg-danger-soft px-3.5 py-[11px]">
      {band.items.map((m, i) => (
        <div key={m.id} className="flex flex-wrap items-center gap-x-3.5 gap-y-2.5">
          {i === 0
            ? <span aria-hidden="true" className="grid size-[34px] shrink-0 place-items-center rounded-[9px] bg-white text-danger"><TriangleAlert className="size-[17px]" /></span>
            : <span aria-hidden="true" className="w-[34px] shrink-0" />}
          <div className="min-w-[220px] flex-1">
            {i === 0 && (
              <div className="text-[13px] font-extrabold text-danger">
                {band.total === 1 ? 'جلسة انقضت دون محضر' : `${countNoun(band.total, HEARINGS)} ${band.total === 2 ? 'انقضتا' : 'انقضت'} دون محضر`}
              </div>
            )}
            <div className="flex flex-wrap items-center gap-1.5 text-[12.5px] text-ink-2">
              {m.case && <Code href={m.case.canView ? `/cases/${m.case.id}` : null}>{m.case.number}</Code>}
              {m.case?.subject}
              <span>· {formatWeekdayDay(m.date)} <span dir="ltr">{m.time}</span></span>
              {m.lawyer && <span>· {m.lawyer}</span>}
            </div>
          </div>
          <div className="flex items-center gap-2 print:hidden">
            <Link href={`/hearings/${m.id}`} className={btn('ghost', 'sm')}>فتح الجلسة</Link>
            {m.can.addMinutes && (
              <Link href={`/hearings/${m.id}/minutes`} className={btn('primary', 'sm')}><FileText aria-hidden="true" />تسجيل المحضر</Link>
            )}
          </div>
        </div>
      ))}
      {more > 0 && (
        <p className="ps-12 text-[12px] text-ink-2">
          و{countNoun(more, { one: 'جلسة أخرى', two: 'جلستان أخريان', few: 'جلسات أخرى', many: 'جلسة أخرى' })} — في تبويب «بانتظار المحضر».
        </p>
      )}
    </div>
  )
}

/** The week: the shared strip (as on the dashboard), then the chosen day's sittings. */
function WeekView({ calendar, focus, today, showLawyer, onCancel, onWeek }: {
  calendar: CalendarWindow
  /** `?week=` — a day «+N أخرى» asked to open. */
  focus: string | null
  today: string
  showLawyer: boolean
  onCancel: (row: HearingRow) => void
  onWeek: (week: string | null) => void
}) {
  const inWeek = (d: string | null) => d !== null && d >= calendar.start && d <= calendar.end
  const initial = inWeek(focus) ? (focus as string) : inWeek(today) ? today : calendar.start
  const [selected, setSelected] = useState(initial)

  // A new week arrived: select the asked day, else today, else its Sunday.
  useEffect(() => {
    setSelected(initial)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [calendar.start, focus])

  const byDay = groupByDay(calendar.rows)
  const days = daysBetweenInclusive(calendar.start, calendar.end).map((date) => {
    const rows = byDay.get(date) ?? []
    return {
      date,
      // A cancelled sitting is not a sitting the lawyer attends that day.
      hearings: rows.filter((h) => h.phase !== 'cancelled').length,
      lateHearings: rows.some((h) => h.phase === 'missing'),
    }
  })
  const rows = byDay.get(selected) ?? []

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 border-t border-line-2 px-4 py-2.5 print:hidden">
        <WeekNav
          start={calendar.start}
          end={calendar.end}
          onPrev={() => onWeek(addDaysYmd(calendar.start, -7))}
          onNext={() => onWeek(addDaysYmd(calendar.start, 7))}
          onThisWeek={inWeek(today) ? null : () => onWeek(null)}
        />
      </div>
      <WeekStrip days={days} today={today} selected={selected} onSelect={setSelected} />
      <AgendaDay date={selected} days={null} count={rows.length} sticky={false}>
        {rows.length === 0 ? (
          <p className="px-4 py-[22px] text-center text-[13px] text-subtle">
            {isWeekend(selected) ? 'عطلة نهاية الأسبوع — المحاكم لا تنعقد.' : 'لا جلسات في هذا اليوم.'}
          </p>
        ) : rows.map((h) => <AgendaRow key={h.id} row={h} showLawyer={showLawyer} onCancel={onCancel} />)}
      </AgendaDay>
      <span className="sr-only" aria-live="polite">{formatDayLong(selected)}</span>
    </>
  )
}

/** The month: a Gregorian grid with its own title, paging and legend. */
function MonthView({ calendar, today, onMonth, onOpenDay }: {
  calendar: CalendarWindow
  today: string
  onMonth: (month: number | null, year: number | null) => void
  onOpenDay: (date: string) => void
}) {
  const month = calendar.month ?? Number(today.slice(5, 7))
  const year = calendar.year ?? Number(today.slice(0, 4))
  const prev = shiftMonth(month, year, -1)
  const next = shiftMonth(month, year, 1)
  const isThisMonth = month === Number(today.slice(5, 7)) && year === Number(today.slice(0, 4))
  const nav = 'grid size-[30px] place-items-center rounded-lg text-muted transition-colors hover:bg-navy-50 hover:text-navy-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-500/70'

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 border-t border-line-2 px-4 py-2.5">
        <div className="flex items-center gap-1 print:hidden">
          <button type="button" onClick={() => onMonth(prev.month, prev.year)} aria-label="الشهر السابق" className={nav}>
            <ChevronRight className="size-4" aria-hidden="true" />
          </button>
        </div>
        <b aria-live="polite" className="min-w-[120px] text-center text-[15px] text-navy-900">{monthTitle(month, year)}</b>
        <div className="flex items-center gap-1 print:hidden">
          <button type="button" onClick={() => onMonth(next.month, next.year)} aria-label="الشهر التالي" className={nav}>
            <ChevronLeft className="size-4" aria-hidden="true" />
          </button>
          {!isThisMonth && (
            <button type="button" onClick={() => onMonth(null, null)} className={btn('ghost', 'sm')}>اليوم</button>
          )}
        </div>
        <ul aria-label="دليل الألوان" className="ms-auto flex flex-wrap gap-3 text-[12px] text-muted">
          {MONTH_LEGEND.map((l) => (
            <li key={l.phase} className="inline-flex items-center gap-1.5">
              <i aria-hidden="true" className={cn('inline-block size-2.5 rounded-[3px]', l.swatch)} />{l.label}
            </li>
          ))}
        </ul>
      </div>
      <MonthGrid start={calendar.start} end={calendar.end} month={month} rows={calendar.rows} today={today} onOpenDay={onOpenDay} />
    </>
  )
}
