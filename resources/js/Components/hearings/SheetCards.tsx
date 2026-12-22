import type { ReactNode } from 'react'
import { Link, router } from '@inertiajs/react'
import {
  BellRing, CalendarClock, Check, ChevronLeft, ClipboardList, Download, FolderOpen, Gavel, History, Landmark, ListChecks,
  Plus, ScrollText,
} from 'lucide-react'
import { Card, CardHead, Pill, TONE } from '@/Components/dashboard/kit'
import { CopyButton } from '@/Components/record/Masthead'
import { DateLeaf } from '@/Components/record/DateLeaf'
import { useConfirm } from '@/Components/ui/ConfirmDialog'
import { btn, ICON_ACTION, TEXT_LINK } from '@/Components/ui/buttonStyles'
import { useLookup } from '@/lib/lookups'
import { notify } from '@/lib/notify'
import { HEARING_PHASE, hearingResultTone, taskStatus } from '@/lib/statuses'
import { dayPeriod, dueIn, formatDay, formatWeekdayDay, lateBy, relativeDays } from '@/lib/format'
import { reminderLabel } from '@/lib/reminders'
import { cn } from '@/lib/utils'
import type {
  HearingDocument, HearingIdentity, HearingMinutesView, HearingTask, NextHearing, PreviousHearing, SeriesItem,
} from '@/types/hearings'

/** The result's label and tone — both the `hearing_result` lookup's own. */
export function useResult() {
  const results = useLookup('hearing_result')
  return (key?: string | null) => ({
    label: key ? results.label(key) : '—',
    tone: hearingResultTone(key, key ? results.options.find((o) => o.value === key)?.color : null),
  })
}

/** A labelled block of the minutes — «الوقائع», «قرار المحكمة», «الإجراء التالي». */
export function FieldCard({ icon, label, children, strong }: { icon: ReactNode; label: string; children: ReactNode; strong?: boolean }) {
  return (
    <div className={cn('rounded-xl border px-3.5 py-3', strong ? 'border-gold-100 bg-gold-50' : 'border-line-2 bg-surface-2')}>
      <div className="mb-1.5 flex items-center gap-2 text-[12.5px] font-extrabold text-navy-900 [&>svg]:size-[15px] [&>svg]:text-gold-600">
        {icon}{label}
      </div>
      <div className={cn('whitespace-pre-line text-[13.5px] leading-[1.95] text-ink', strong && 'font-bold')}>{children}</div>
    </div>
  )
}

/** «ما انتهت إليه الجلسة السابقة» — the last held sitting and what it asked for this one. */
export function PreviousCard({ previous, actionLabel = 'الإجراء المطلوب لهذه الجلسة', showAttendance }: {
  previous: PreviousHearing
  actionLabel?: string
  showAttendance?: boolean
}) {
  const types = useLookup('hearing_type')
  const attendance = useLookup('client_attendance')
  const result = useResult()(previous.minutes?.result)
  const m: HearingMinutesView | null = previous.minutes

  return (
    <Card weight="soft" labelledBy="hs-prev">
      <CardHead
        id="hs-prev"
        icon={<History className="size-4" />}
        title="ما انتهت إليه الجلسة السابقة"
        subtitle={`${formatWeekdayDay(previous.date)} · ${types.label(previous.type)}`}
      >
        {m?.result && <Pill tone={result.tone}>{result.label}</Pill>}
        <Link href={`/hearings/${previous.id}`} className={TEXT_LINK}>المحضر <ChevronLeft className="size-3.5" aria-hidden="true" /></Link>
      </CardHead>
      <div className="grid gap-3 p-4">
        {m?.proceedings
          ? <FieldCard icon={<ScrollText />} label="الوقائع">{m.proceedings}</FieldCard>
          : <p className="text-[12.5px] text-subtle">لم يُسجَّل محضر لتلك الجلسة.</p>}
        {(m?.decision || m?.nextAction || (showAttendance && m?.attendance)) && (
          <dl className="grid grid-cols-[repeat(auto-fit,minmax(190px,1fr))] gap-x-6 gap-y-3.5">
            {m?.decision && <KV k="قرار المحكمة" v={m.decision} />}
            {m?.nextAction && <KV k={actionLabel} v={m.nextAction} />}
            {showAttendance && m?.attendance && <KV k="حضور الموكّل" v={attendance.label(m.attendance)} />}
          </dl>
        )}
      </div>
    </Card>
  )
}

function KV({ k, v }: { k: string; v: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="mb-0.5 text-[11.5px] font-bold text-muted">{k}</dt>
      <dd className="text-[14px] font-semibold text-ink">{v}</dd>
    </div>
  )
}

/**
 * The case's open tasks — «التحضير للجلسة» on an upcoming sheet (due by the
 * sitting), «مهام مفتوحة على القضية» elsewhere — completed in place, with the
 * tasks page's confirmation.
 */
export function TasksCard({ id, title, subtitle, tasks, prepHref, empty }: {
  id: string
  title: string
  subtitle?: string
  tasks: HearingTask[]
  /** «مهمة تحضير» — the task form with the case and the day before the sitting. */
  prepHref?: string | null
  empty: string
}) {
  const priorities = useLookup('task_priority')
  const { confirm, confirmDialog } = useConfirm()

  async function complete(t: HearingTask) {
    const ok = await confirm({
      title: `تأكيد إنجاز «${t.title}»؟`,
      message: 'ستُنقل المهمة إلى حالة «مكتملة» ويتوقف تذكيرها.',
      confirmLabel: 'إنجاز المهمة',
      tone: 'gold',
    })
    if (ok) {
      router.post(`/tasks/${t.id}/complete`, {}, {
        preserveScroll: true,
        onError: () => notify.error('تعذّر إنجاز المهمة'),
      })
    }
  }

  return (
    <Card labelledBy={id}>
      <CardHead id={id} tone="gold" icon={<ListChecks className="size-4" />} title={title} subtitle={subtitle}>
        {prepHref && (
          <Link href={prepHref} className={btn('ghost', 'sm')}><Plus aria-hidden="true" />مهمة تحضير</Link>
        )}
      </CardHead>
      {tasks.length === 0 ? (
        <p className="px-4 py-5 text-center text-[12.5px] text-subtle">{empty}</p>
      ) : (
        <ul>
          {tasks.map((t) => {
            const late = t.days < 0
            const status = late ? { label: `متأخرة ${lateBy(t.days)}`, tone: 'danger' as const }
              : t.days === 0 ? { label: 'تستحق اليوم', tone: 'gold' as const }
                : { label: dueIn(t.days), tone: taskStatus(t.status).tone }
            const meta = [
              t.assignee,
              `أولوية ${priorities.label(t.priority)}`,
              late ? `كانت تستحق ${formatWeekdayDay(t.due)}` : `تستحق ${formatWeekdayDay(t.due)}`,
            ]
            return (
              <li key={t.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2.5 border-t border-line-2 px-4 py-2.5 first:border-t-0">
                <span aria-hidden="true" className={cn('grid size-[30px] place-items-center rounded-lg [&>svg]:size-[15px]', TONE[late ? 'danger' : 'info'])}>
                  <ClipboardList />
                </span>
                <div className="min-w-0">
                  {t.can.view ? (
                    <Link href={`/tasks/${t.id}`} className="block truncate text-[13px] font-bold text-ink hover:text-navy-700 hover:underline hover:underline-offset-[3px]">{t.title}</Link>
                  ) : (
                    <span className="block truncate text-[13px] font-bold text-ink">{t.title}</span>
                  )}
                  <div className="truncate text-[12px] text-subtle">{meta.filter(Boolean).join(' · ')}</div>
                </div>
                <div className="flex items-center gap-1.5">
                  <Pill tone={status.tone}>{status.label}</Pill>
                  {t.can.complete && (
                    <button
                      type="button"
                      onClick={() => void complete(t)}
                      aria-label={`إنجاز المهمة «${t.title}»`}
                      className={cn(ICON_ACTION, 'hover:border-transparent hover:bg-success-soft hover:text-success print:hidden')}
                    >
                      <Check className="size-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}
      {confirmDialog}
    </Card>
  )
}

/** «مستندات للجلسة» — the case's documents, downloaded through the server route (SEC-08). */
export function DocumentsCard({ documents }: { documents: HearingDocument[] }) {
  return (
    <Card weight="soft" labelledBy="hs-docs">
      <CardHead id="hs-docs" icon={<FolderOpen className="size-4" />} title="مستندات للجلسة" subtitle="من ملف القضية — للطباعة أو العرض أمام الدائرة" />
      {documents.length === 0 ? (
        <p className="px-4 py-5 text-center text-[12.5px] text-subtle">لا مستندات في ملف القضية.</p>
      ) : (
        <ul>
          {documents.map((d) => (
            <li key={d.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2.5 border-t border-line-2 px-4 py-2.5 first:border-t-0">
              <span aria-hidden="true" className={cn('grid size-[30px] place-items-center rounded-lg font-mono text-[9px] font-extrabold uppercase', TONE[d.type === 'pdf' ? 'danger' : 'info'])}>
                {(d.type ?? '').slice(0, 4) || '—'}
              </span>
              <div className="min-w-0">
                <span className="block truncate text-[13px] font-bold text-ink">{d.name}</span>
                <div className="truncate text-[12px] text-subtle">{[d.uploader, d.date ? formatDay(d.date) : null].filter(Boolean).join(' · ')}</div>
              </div>
              <a href={`/documents/${d.id}/download`} aria-label={`تنزيل «${d.name}»`} className={cn(ICON_ACTION, 'print:hidden')}>
                <Download className="size-4" aria-hidden="true" />
              </a>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

/** «المكان» — the court, the division and the Najiz number, one tap from the clipboard. */
export function PlaceCard({ hearing: h }: { hearing: HearingIdentity }) {
  return (
    <Card weight="soft" labelledBy="hs-place">
      <CardHead id="hs-place" icon={<Landmark className="size-4" />} title="المكان" />
      <dl className="grid gap-3.5 p-4">
        <KV k="المحكمة" v={h.court?.label ?? '—'} />
        <KV k="الدائرة" v={h.division || '—'} />
        {h.case?.najiz && (
          <div className="min-w-0">
            <dt className="mb-0.5 text-[11.5px] font-bold text-muted">رقم القضية في ناجز</dt>
            <dd className="flex items-center gap-1.5 text-[14px] font-semibold text-ink">
              <span dir="ltr" className="font-mono">{h.case.najiz}</span>
              <CopyButton value={h.case.najiz} label="رقم ناجز" />
            </dd>
          </div>
        )}
      </dl>
    </Card>
  )
}

/** «التذكير» — sent when, or due when (the day `reminder_days` before, at 08:00). */
export function ReminderCard({ reminder, now }: { reminder: HearingIdentity['reminder']; now: string }) {
  const sentDate = reminder.sent?.slice(0, 10)
  const atDate = reminder.at?.slice(0, 10)
  const dayWord = (date: string) => (date === now.slice(0, 10) ? 'اليوم' : formatWeekdayDay(date))
  const lead = reminder.days === 0 ? 'في يوم الجلسة' : `${reminderLabel(reminder.days)} من الجلسة`

  return (
    <Card weight="soft" labelledBy="hs-rem">
      <CardHead id="hs-rem" tone="success" icon={<BellRing className="size-4" />} title="التذكير" />
      <div className="px-4 py-3.5 text-[13px] leading-[1.8] text-ink">
        {reminder.sent && sentDate ? (
          <>أُرسل التذكير <b>{dayWord(sentDate)} الساعة <span dir="ltr">{reminder.sent.slice(11, 16)}</span></b> — {lead}.</>
        ) : atDate ? (
          <>يُرسل التذكير <b>{dayWord(atDate)} الساعة <span dir="ltr">{reminder.at?.slice(11, 16)}</span></b> — {lead}.</>
        ) : 'لا تذكير لهذه الجلسة.'}
        <div className="mt-1 text-[12px] text-subtle">تغيير الموعد أو مهلة التذكير يعيد ضبط التذكير.</div>
      </div>
    </Card>
  )
}

/** «جلسات هذه القضية» — the series in order, this sitting marked, the others links. */
export function SeriesCard({ series }: { series: SeriesItem[] }) {
  const types = useLookup('hearing_type')
  const result = useResult()

  return (
    <Card weight="soft" labelledBy="hs-series">
      <CardHead id="hs-series" icon={<Gavel className="size-4" />} title="جلسات هذه القضية" />
      <ol>
        {series.map((s, i) => {
          const what = `${types.label(s.type)} · ${formatWeekdayDay(s.date)}`
          const state = s.result ? result(s.result).label : HEARING_PHASE[s.phase].label
          return (
            <li
              key={s.id}
              aria-current={s.current ? 'true' : undefined}
              className={cn('grid grid-cols-[22px_minmax(0,1fr)_auto] items-center gap-2.5 border-t border-line-2 px-4 py-[9px] text-[12.5px] first:border-t-0', s.current && 'bg-gold-50')}
            >
              <span aria-hidden="true" className={cn('grid size-[22px] place-items-center rounded-full text-[11px] font-extrabold', s.current ? 'bg-gold-500 text-navy-900' : 'bg-line-2 text-ink-2')}>
                <span dir="ltr">{i + 1}</span>
              </span>
              <div className="min-w-0">
                {s.current
                  ? <span className="font-bold text-ink">{what}</span>
                  : <Link href={`/hearings/${s.id}`} className={cn('font-bold text-ink hover:text-navy-700 hover:underline', s.phase === 'cancelled' && 'text-muted line-through')}>{what}</Link>}
                <div className="text-[11.5px] text-subtle">{s.current ? `هذه الجلسة${s.result ? ` · ${state}` : ''}` : state}</div>
              </div>
              {!s.current && <ChevronLeft className="size-3.5 text-faint" aria-hidden="true" />}
            </li>
          )
        })}
      </ol>
    </Card>
  )
}

/** «الجلسة التالية» on a held sheet — the next in the series, or the date the minutes set. */
export function NextCard({ next, minutesDate, minutesTime }: {
  next: NextHearing | null
  minutesDate?: string | null
  minutesTime?: string | null
}) {
  const types = useLookup('hearing_type')

  return (
    <Card weight="soft" labelledBy="hs-next">
      <CardHead id="hs-next" tone="gold" icon={<CalendarClock className="size-4" />} title="الجلسة التالية" />
      {next ? (
        <Link href={`/hearings/${next.id}`} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-navy-25">
          <DateLeaf date={next.date} tone={next.phase === 'missing' ? 'red' : 'gold'} />
          <span className="min-w-0">
            <span className="block font-bold text-ink">{formatWeekdayDay(next.date)} · <span dir="ltr">{next.time}</span> {dayPeriod(next.time)}</span>
            <span className="text-[12px] text-subtle">{types.label(next.type)} · {relativeDays(next.days)}</span>
          </span>
        </Link>
      ) : (
        <p className="px-4 py-3.5 text-[12.5px] leading-[1.8] text-subtle">
          لم تُجدوَل جلسة بعدها.
          {minutesDate && <> حدّد المحضر موعدها: <b className="text-ink">{formatWeekdayDay(minutesDate)}{minutesTime && <> · <span dir="ltr">{minutesTime}</span></>}</b>.</>}
        </p>
      )}
    </Card>
  )
}
