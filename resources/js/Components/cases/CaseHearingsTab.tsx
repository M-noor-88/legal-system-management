import { Link, router } from '@inertiajs/react'
import { CalendarPlus, Gavel } from 'lucide-react'
import { Initial, Pill } from '@/Components/dashboard/kit'
import { ListEmpty } from '@/Components/list/PageHead'
import { LIST_TABLE, LIST_TBODY, LIST_TD, LIST_TD_DANGER, LIST_TH, LIST_THEAD, LIST_TR, LIST_TR_DANGER } from '@/Components/list/tableStyles'
import { btn, TEXT_LINK } from '@/Components/ui/buttonStyles'
import { useLookup } from '@/lib/lookups'
import { hearingResultTone, hearingState } from '@/lib/statuses'
import { countNoun, formatWeekdayDay, lateBy, relativeDays } from '@/lib/format'
import { HEARINGS } from '@/lib/cases'
import { cn } from '@/lib/utils'
import type { CaseHearing } from '@/types/cases'

/** Every sitting of the case, newest first, with what each decided. */
export function CaseHearingsTab({ caseId, hearings, now, canSchedule }: {
  caseId: string
  hearings: CaseHearing[]
  now: string
  canSchedule: boolean
}) {
  const types = useLookup('hearing_type')
  const results = useLookup('hearing_result')
  const upcoming = hearings.filter((h) => h.status === 'scheduled' && `${h.date} ${h.time}` >= now).length

  const schedule = canSchedule && (
    <Link href={`/hearings/create?case_id=${caseId}`} className={btn('primary', 'sm')}>
      <CalendarPlus aria-hidden="true" />جدولة جلسة
    </Link>
  )

  if (hearings.length === 0) {
    return (
      <ListEmpty icon={<Gavel />} title="لا جلسات بعد" actions={schedule}>
        تُجدول جلسات القضية من هنا، ويُسجَّل محضر كل جلسة بعد انعقادها.
      </ListEmpty>
    )
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 border-b border-line-2 p-3">
        <span className="text-[12.5px] text-muted">
          {countNoun(hearings.length, HEARINGS)}
          {upcoming > 0 && <> · {upcoming === 1 ? 'جلسة واحدة قادمة' : `${countNoun(upcoming, HEARINGS)} قادمة`}</>}
        </span>
        {schedule && <span className="ms-auto">{schedule}</span>}
      </div>
      <div className="overflow-x-auto max-[760px]:overflow-visible">
        <table className={LIST_TABLE}>
          <thead className={LIST_THEAD}>
            <tr>
              <th scope="col" className={LIST_TH}>الموعد</th>
              <th scope="col" className={LIST_TH}>النوع</th>
              <th scope="col" className={LIST_TH}>النتيجة</th>
              <th scope="col" className={LIST_TH}>القرار / الإجراء التالي</th>
              <th scope="col" className={LIST_TH}>المحامي</th>
              <th scope="col" className={LIST_TH}><span className="sr-only">إجراءات</span></th>
            </tr>
          </thead>
          <tbody className={LIST_TBODY}>
            {hearings.map((h) => {
              const state = hearingState(h, now)
              const late = state.tone === 'danger'
              const ahead = h.status === 'scheduled' && !late
              const td = cn(LIST_TD, late && LIST_TD_DANGER)
              const m = h.minutes
              return (
                <tr
                  key={h.id}
                  onClick={h.can.view ? () => router.visit(`/hearings/${h.id}`) : undefined}
                  className={cn(LIST_TR, !h.can.view && 'cursor-default', late && LIST_TR_DANGER)}
                >
                  <td data-l="الموعد" className={td}>
                    <div className="flex flex-col whitespace-nowrap leading-[1.35]">
                      <span className="font-bold text-ink">{formatWeekdayDay(h.date)} · <span dir="ltr">{h.time}</span></span>
                      <span className={cn('text-[11.5px] font-bold', late ? 'text-danger' : ahead && h.days <= 7 ? 'text-gold-700' : 'text-subtle')}>
                        {late ? lateBy(h.days) : ahead ? relativeDays(h.days) : state.label}
                      </span>
                    </div>
                  </td>
                  <td data-l="النوع" className={td}>{types.label(h.type)}</td>
                  <td data-l="النتيجة" className={td}>
                    {m?.result
                      ? <Pill tone={hearingResultTone(m.result)}>{results.label(m.result)}</Pill>
                      : <Pill tone={state.tone}>{state.label}</Pill>}
                  </td>
                  <td data-l="القرار / الإجراء التالي" className={cn(td, 'max-w-[320px]')}>
                    {m?.decision || m?.nextAction ? (
                      <>
                        {m.decision && <span className="block font-semibold text-ink">{m.decision}</span>}
                        {m.nextAction && <span className="block text-[12px] text-subtle">{m.nextAction}</span>}
                      </>
                    ) : <span className="text-subtle">—</span>}
                  </td>
                  <td data-l="المحامي" className={td}>
                    {h.lawyer ? <span className="inline-flex items-center gap-[7px] whitespace-nowrap"><Initial name={h.lawyer} />{h.lawyer}</span> : <span className="text-subtle">—</span>}
                  </td>
                  <td className={cn(td, 'max-[760px]:pt-2')} onClick={(e) => e.stopPropagation()}>
                    <div className="flex justify-end max-[760px]:justify-start">
                      {late && h.can.addMinutes ? (
                        <Link href={`/hearings/${h.id}/minutes`} className={btn('ghost', 'sm')}>تسجيل المحضر</Link>
                      ) : h.can.view ? (
                        <Link href={`/hearings/${h.id}`} className={TEXT_LINK}>{m ? 'المحضر' : 'فتح'}</Link>
                      ) : null}
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </>
  )
}
