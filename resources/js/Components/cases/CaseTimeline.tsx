import { useState } from 'react'
import { Link } from '@inertiajs/react'
import { CalendarClock, Check, ChevronLeft, Flag, Gavel, History, ListChecks, MessageSquare, Paperclip } from 'lucide-react'
import { Card, CardHead, Pill } from '@/Components/dashboard/kit'
import { Segmented } from '@/Components/form/Segmented'
import { Timeline, type TimelineItem } from '@/Components/record/Timeline'
import { TEXT_LINK } from '@/Components/ui/buttonStyles'
import { useLookup } from '@/lib/lookups'
import { hearingResultTone, hearingState, taskStatus } from '@/lib/statuses'
import { AR_MONTHS, countNoun, formatDayLong, formatDayShort, formatWeekdayDay, lateBy, parseYmd, relativeDays } from '@/lib/format'
import { reminderText, timelineEvents, type TimelineEvent } from '@/lib/cases'
import type { CaseDocumentRow, CaseHearing, CaseNoteRow, CaseTask } from '@/types/cases'

type Lens = 'hearings' | 'all'

/** «15–16 مايو» for a run inside one month, «30 أبريل – 2 مايو» across two. */
function dayRange(from: string, to: string): string {
  if (from === to) return formatWeekdayDay(from)
  const a = parseYmd(from)
  const b = parseYmd(to)
  if (a && b && a.m === b.m && a.y === b.y) return `${a.d}–${b.d} ${AR_MONTHS[a.m - 1]}`
  return `${formatDayShort(from)} – ${formatDayShort(to)}`
}

function docsLine(docs: CaseDocumentRow[]): string {
  const names = docs.map((d) => d.name)
  if (names.length === 1) return `رُفع مستند: ${names[0]}`
  if (names.length === 2) return `رُفع مستندان: ${names[0]}، و${names[1]}`
  const shown = names.slice(0, 3).join('، ')
  return `رُفعت ${countNoun(names.length, { one: 'مستند', two: 'مستندان', few: 'مستندات', many: 'مستنداً' })}: ${shown}${names.length > 3 ? '…' : ''}`
}

/**
 * «مسار القضية» — the case told sitting by sitting, newest first: the coming
 * one in gold, the held ones with the body of their minutes, the filing at the
 * bottom. «كل الأحداث» folds in tasks, notes and documents.
 */
export function CaseTimeline({ hearings, tasks, notes, documents, filed, openedBy, now, court }: {
  hearings?: CaseHearing[]
  tasks?: CaseTask[]
  notes?: CaseNoteRow[]
  documents?: CaseDocumentRow[]
  filed: string | null
  openedBy: string | null
  now: string
  /** The case's court line — a sitting without its own court sits there. */
  court: string | null
}) {
  const [lens, setLens] = useState<Lens>('hearings')
  const types = useLookup('hearing_type')
  const results = useLookup('hearing_result')
  const attendance = useLookup('client_attendance')

  const events = timelineEvents({ hearings, tasks, notes, documents, filed }, lens === 'all')
  const canFold = Boolean(tasks?.length || notes?.length || documents?.length)

  function item(e: TimelineEvent): TimelineItem {
    switch (e.kind) {
      case 'hearing': {
        const h = e.hearing
        const state = hearingState(h, now)
        const place = [h.court ?? court, h.division].filter(Boolean).join(' — ')
        const sub = [place, h.lawyer, h.status === 'scheduled' ? reminderText(h.reminder) : null].filter(Boolean).join(' · ')
        const date = <>{formatDayLong(h.date)} · <span dir="ltr">{h.time}</span></>
        const what = `جلسة ${types.label(h.type)}`

        if (h.status === 'completed') {
          const m = h.minutes
          return {
            key: e.key, state: 'done', icon: <Gavel />, date, what,
            badge: m?.result
              ? <Pill tone={hearingResultTone(m.result)}>{results.label(m.result)}</Pill>
              : <Pill tone={state.tone}>{state.label}</Pill>,
            link: h.can.view && <Link href={`/hearings/${h.id}`} className={TEXT_LINK}>المحضر <ChevronLeft className="size-3.5" aria-hidden="true" /></Link>,
            rows: m ? [
              ...(m.proceedings ? [{ k: 'الوقائع', v: m.proceedings }] : []),
              ...(m.decision ? [{ k: 'قرار المحكمة', v: m.decision, strong: true }] : []),
              ...(m.nextAction ? [{ k: 'الإجراء التالي', v: m.nextAction }] : []),
              ...(m.attendance ? [{ k: 'حضور الموكّل', v: attendance.label(m.attendance) }] : []),
            ] : undefined,
          }
        }

        if (h.status === 'scheduled' && state.tone === 'danger') {
          return {
            key: e.key, state: 'miss', icon: <CalendarClock />, date, what, sub,
            badge: <Pill tone="danger">{state.label} · {lateBy(h.days)}</Pill>,
            link: h.can.addMinutes
              ? <Link href={`/hearings/${h.id}/minutes`} className={TEXT_LINK}>تسجيل المحضر <ChevronLeft className="size-3.5" aria-hidden="true" /></Link>
              : h.can.view && <Link href={`/hearings/${h.id}`} className={TEXT_LINK}>فتح الجلسة <ChevronLeft className="size-3.5" aria-hidden="true" /></Link>,
          }
        }

        if (h.status === 'scheduled') {
          return {
            key: e.key, state: 'next', icon: <CalendarClock />, date, what, sub,
            badge: <Pill tone={state.tone}>{state.label}{h.days > 0 && ` · ${relativeDays(h.days)}`}</Pill>,
            link: h.can.view && <Link href={`/hearings/${h.id}`} className={TEXT_LINK}>فتح الجلسة <ChevronLeft className="size-3.5" aria-hidden="true" /></Link>,
          }
        }

        return { key: e.key, state: 'event', icon: <Gavel />, date, what, badge: <Pill tone={state.tone}>{state.label}</Pill> }
      }

      case 'task': {
        const t = e.task
        const done = t.status === 'completed'
        const status = taskStatus(t.status)
        return {
          key: e.key, state: 'event', icon: done ? <Check /> : <ListChecks />,
          date: formatWeekdayDay(t.due),
          what: done ? `أُنجزت: ${t.title}` : `مهمة تستحق: ${t.title}`,
          badge: <Pill tone={status.tone}>{status.label}</Pill>,
        }
      }

      case 'note':
        return {
          key: e.key, state: 'event', icon: <MessageSquare />,
          date: formatWeekdayDay(e.note.date),
          what: e.note.author ? `ملاحظة من ${e.note.author.name}` : 'ملاحظة',
          sub: <span className="line-clamp-2 whitespace-pre-line">{e.note.content}</span>,
        }

      case 'docs':
        return { key: e.key, state: 'event', icon: <Paperclip />, date: dayRange(e.from, e.to), what: docsLine(e.documents) }

      case 'filed':
        return {
          key: e.key, state: 'off', icon: <Flag />,
          date: formatDayLong(e.date),
          what: 'قيد الدعوى',
          sub: openedBy ? `فُتح الملف في النظام بواسطة ${openedBy}` : undefined,
        }
    }
  }

  return (
    <Card weight="soft" labelledBy="cf-tl">
      <CardHead id="cf-tl" icon={<History className="size-4" />} title="مسار القضية" subtitle="كل جلسة بما جرى فيها وما تقرّر، الأحدث أولاً">
        {canFold && (
          <span className="print:hidden">
            <Segmented<Lens>
              label="ما يُعرض في المسار"
              size="sm"
              value={lens}
              onChange={setLens}
              options={[{ value: 'hearings', label: 'الجلسات' }, { value: 'all', label: 'كل الأحداث' }]}
            />
          </span>
        )}
      </CardHead>
      {events.length === 0 ? (
        <p className="px-4 py-6 text-center text-[12.5px] text-subtle">لم تُجدول جلسات لهذه القضية بعد.</p>
      ) : (
        <Timeline label="مسار القضية" items={events.map(item)} />
      )}
    </Card>
  )
}
