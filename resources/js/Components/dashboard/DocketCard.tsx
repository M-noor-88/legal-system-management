import { useEffect, useState } from 'react'
import { Link, router } from '@inertiajs/react'
import { CalendarDays, ClipboardList, Landmark } from 'lucide-react'
import { cn } from '@/lib/utils'
import { usePermissions } from '@/lib/permissions'
import { addDaysYmd, dayPeriod, formatCount, formatDayLong, isWeekend } from '@/lib/format'
import { WeekNav, WeekStrip } from '@/Components/calendar/WeekStrip'
import { Card, CardHead, Code, EmptyBlock, Initial, MoreLink, Pill } from './kit'
import type { Docket } from './types'

/**
 * «الأسبوع القضائي» — the shared week strip (Components/calendar/WeekStrip,
 * also the hearings schedule's week view), each day showing its hearings and
 * the tasks falling due. Paging weeks is a partial reload of `docket` only.
 */
export function DocketCard({ docket, today }: { docket: Docket; today: string }) {
  const { can } = usePermissions()
  const inWeek = (d: string) => d >= docket.weekStart && d <= docket.weekEnd
  const [selected, setSelected] = useState(() => (inWeek(today) ? today : docket.weekStart))
  const [loading, setLoading] = useState(false)

  // A new week arrived: select today if it is in it, otherwise its Sunday.
  useEffect(() => {
    setSelected(inWeek(today) ? today : docket.weekStart)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [docket.weekStart, today])

  function goTo(week: string | null) {
    router.get('/dashboard', week ? { week } : {}, {
      only: ['docket'],
      preserveState: true,
      preserveScroll: true,
      replace: true,
      onStart: () => setLoading(true),
      onFinish: () => setLoading(false),
    })
  }

  const day = docket.days.find((d) => d.date === selected) ?? docket.days[0]
  const isThisWeek = inWeek(today)
  const total = docket.days.reduce((n, d) => n + d.hearings.length + d.tasks.length, 0)

  return (
    <Card labelledBy="dash-docket">
      <CardHead
        id="dash-docket"
        icon={<CalendarDays className="size-4" />}
        title="الأسبوع القضائي"
        subtitle="الجلسات والمهام المستحقة · الأحد إلى الخميس"
      >
        <WeekNav
          start={docket.weekStart}
          end={docket.weekEnd}
          onPrev={() => goTo(addDaysYmd(docket.weekStart, -7))}
          onNext={() => goTo(addDaysYmd(docket.weekStart, 7))}
          onThisWeek={isThisWeek ? null : () => goTo(null)}
        />
        {can('hearings.viewAny') && <MoreLink href="/hearings/calendar">التقويم الكامل</MoreLink>}
      </CardHead>

      <div className={cn('transition-opacity duration-150', loading && 'opacity-50')} aria-busy={loading}>
        <WeekStrip
          today={today}
          selected={selected}
          onSelect={setSelected}
          days={docket.days.map((d) => ({
            date: d.date,
            hearings: d.hearings.length,
            tasks: d.tasks.length,
            // As before the extraction: anything late on the day tints the task count.
            lateTasks: d.hearings.some((h) => h.status.tone === 'danger') || d.tasks.some((t) => t.status.tone === 'danger'),
          }))}
        />

        {total === 0 ? (
          <div className="border-t border-line-2">
            <EmptyBlock icon={<CalendarDays className="size-5" />} title="لا جلسات ولا مهام مستحقة في هذا الأسبوع" action={can('hearings.create') ? { label: 'جدولة جلسة', href: '/hearings/create' } : null} />
          </div>
        ) : day && (
          <>
            <div className="flex items-center justify-between gap-2 border-t border-line-2 bg-surface-2 px-4 py-2.5">
              <b className="text-[13px] text-navy-900">{formatDayLong(day.date)}</b>
              <span className="text-[12px] text-subtle">
                جلسات <span dir="ltr">{formatCount(day.hearings.length)}</span> · مهام مستحقة <span dir="ltr">{formatCount(day.tasks.length)}</span>
              </span>
            </div>
            {day.hearings.length === 0 && day.tasks.length === 0 ? (
              <p className="px-4 py-6 text-center text-[13px] text-subtle">
                {isWeekend(day.date) ? 'عطلة نهاية الأسبوع — لا جلسات ولا مهام مستحقة.' : 'لا جلسات ولا مهام مستحقة في هذا اليوم.'}
              </p>
            ) : (
              <ul className="divide-y divide-line-2">
                {day.hearings.map((h) => (
                  <li key={h.id} className="grid grid-cols-[56px_minmax(0,1fr)] items-center gap-x-3 gap-y-1.5 px-4 py-3 sm:grid-cols-[62px_minmax(0,1fr)_auto]">
                    <div className="leading-tight">
                      <div dir="ltr" className="text-end text-[16px] font-extrabold tabular-nums text-navy-900">{h.time}</div>
                      <div className="text-[11px] font-semibold text-subtle">{dayPeriod(h.time)}</div>
                    </div>
                    <div className="min-w-0">
                      <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-[13.5px] font-semibold text-ink">
                        <Pill tone="gold" dot={false}>جلسة {h.type}</Pill>
                        {h.caseNo && <Code>{h.caseNo}</Code>}
                        <Link href={`/hearings/${h.id}`} className="min-w-0 truncate rounded underline-offset-[3px] hover:text-navy-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-500/70">
                          {h.title}
                        </Link>
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[12px] text-subtle">
                        <Landmark className="size-3.5 shrink-0" aria-hidden="true" />
                        <span>{[h.court, h.division].filter(Boolean).join(' · ') || '—'}</span>
                        {h.lawyer && <span className="inline-flex items-center gap-1.5">· <Initial name={h.lawyer} />{h.lawyer}</span>}
                      </div>
                    </div>
                    <div className="col-start-2 sm:col-start-auto"><Pill tone={h.status.tone}>{h.status.label}</Pill></div>
                  </li>
                ))}
                {day.tasks.map((t) => (
                  <li key={t.id} className="grid grid-cols-[56px_minmax(0,1fr)] items-center gap-x-3 gap-y-1.5 px-4 py-3 sm:grid-cols-[62px_minmax(0,1fr)_auto]">
                    <span aria-hidden="true" className="ms-auto grid size-[30px] place-items-center rounded-lg bg-navy-50 text-navy-700">
                      <ClipboardList className="size-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex min-w-0 items-center gap-1.5 text-[13.5px] font-semibold text-ink">
                        {t.caseNo && <Code>{t.caseNo}</Code>}
                        <Link href={`/tasks/${t.id}`} className="min-w-0 truncate rounded underline-offset-[3px] hover:text-navy-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-500/70">
                          {t.title}
                        </Link>
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[12px] text-subtle">
                        <span>مهمة · أولوية {t.priority}</span>
                        {t.assignee && <span className="inline-flex items-center gap-1.5">· <Initial name={t.assignee} />{t.assignee}</span>}
                      </div>
                    </div>
                    <div className="col-start-2 sm:col-start-auto"><Pill tone={t.status.tone}>{t.status.label}</Pill></div>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </Card>
  )
}
