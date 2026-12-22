import { Link } from '@inertiajs/react'
import { Pill } from '@/Components/dashboard/kit'
import { PartiesLine } from '@/Components/record/PartiesLine'
import { useLookup } from '@/lib/lookups'
import { caseStatus, hearingResultTone, taskStatus } from '@/lib/statuses'
import { formatWeekdayDay, relativeDays } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { OpenCase } from '@/types/clients'

const RESULT_TEXT: Record<string, string> = {
  success: 'text-success', warning: 'text-warning', danger: 'text-danger',
  info: 'text-info', gold: 'text-gold-700', navy: 'text-navy-700', neutral: 'text-ink-2',
}

/** A dated value with its time isolated LTR: «الخميس 22 أكتوبر · 10:30». */
function When({ date, time }: { date: string; time?: string | null }) {
  return <>{formatWeekdayDay(date)}{time && <> · <span dir="ltr">{time}</span></>}</>
}

/**
 * One open case on the client's overview — where it stands NOW: the last sitting
 * and what it decided, the next step, and the next sitting (or the one still
 * waiting for its minutes, which outranks it).
 */
export function OpenCaseCard({ item, clientName, hearings, tasks }: {
  item: OpenCase
  clientName: string
  /** The viewer may see hearings — otherwise the two hearing cells are absent. */
  hearings: boolean
  tasks: boolean
}) {
  const types = useLookup('case_type')
  const results = useLookup('hearing_result')
  const hearingTypes = useLookup('hearing_type')
  const status = caseStatus(item.status)

  const cell = 'min-w-0 rounded-[10px] border border-line-2 bg-surface-2 px-[11px] py-[9px]'
  const k = 'text-[11px] font-extrabold text-muted'
  const v = 'text-[13px] font-bold leading-[1.5] text-ink'
  const s = 'truncate text-[12px] text-subtle'

  return (
    <div className="grid gap-2.5 border-t border-line-2 px-4 py-3.5 first:border-t-0">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
        <Link href={`/cases/${item.id}`} dir="ltr" className="inline-block shrink-0 whitespace-nowrap rounded-[5px] border border-line bg-navy-25 px-1.5 font-mono text-[11.5px] font-semibold leading-[18px] text-navy-800 hover:border-gold-500 hover:bg-gold-50 hover:text-gold-700">
          {item.number}
        </Link>
        <span className="whitespace-nowrap rounded-[5px] bg-line-2 px-1.5 text-[11px] font-bold leading-[18px] text-ink-2">{types.label(item.type)}</span>
        <Link href={`/cases/${item.id}`} className="min-w-0 text-[14px] font-extrabold text-ink hover:text-navy-700 hover:underline hover:underline-offset-[3px]">{item.subject}</Link>
        <span className="ms-auto"><Pill tone={status.tone}>{status.label}</Pill></span>
      </div>

      <div className="-mt-1 grid gap-0.5">
        <PartiesLine ours={clientName} clientRole={item.client_role} parties={item.parties} />
        <span className="truncate text-[12px] text-subtle">
          {[item.court, item.division].filter(Boolean).join(' — ')}
          {item.lawyer && <> · المحامي المسؤول {item.lawyer}</>}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-2.5 min-[900px]:grid-cols-3">
        {hearings && (
          <div className={cell}>
            <div className={k}>{item.missed ? 'آخر جلسة بمحضر' : 'آخر جلسة'}</div>
            {item.last ? (
              <>
                <div className={v}>
                  {formatWeekdayDay(item.last.date)}
                  {item.last.result && <> · <span className={RESULT_TEXT[hearingResultTone(item.last.result)]}>{results.label(item.last.result)}</span></>}
                </div>
                {item.last.decision && <div className={s} title={item.last.decision}>{item.last.decision}</div>}
              </>
            ) : (
              <div className={cn(v, 'font-semibold text-subtle')}>لم تنعقد جلسة بعد</div>
            )}
          </div>
        )}

        {(hearings || tasks) && (
          <div className={cell}>
            <div className={k}>الإجراء التالي</div>
            <div className={v}>{item.nextAction ?? item.task?.title ?? <span className="font-semibold text-subtle">لم يُحدَّد</span>}</div>
            {item.task && (
              <div className={s} title={item.task.title}>
                مهمة {taskStatus(item.task.status).label} · تستحق {formatWeekdayDay(item.task.date)}
              </div>
            )}
          </div>
        )}

        {hearings && (item.missed ? (
          <div className={cn(cell, 'border-danger-line bg-danger-25')}>
            <div className={cn(k, 'text-danger')}>بانتظار المحضر</div>
            <div className={v}><When date={item.missed.date} time={item.missed.time} /></div>
            <div className={s}>{item.next ? <>الجلسة القادمة <When date={item.next.date} time={item.next.time} /></> : 'لا جلسة قادمة مجدولة بعد'}</div>
          </div>
        ) : (
          <div className={cell}>
            <div className={k}>الجلسة القادمة</div>
            {item.next ? (
              <>
                <div className={v}><When date={item.next.date} time={item.next.time} /></div>
                <div className={s}>{hearingTypes.label(item.next.type)} · {relativeDays(item.next.days)}</div>
              </>
            ) : (
              <div className={cn(v, 'font-semibold text-subtle')}>لم تُجدول بعد</div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
