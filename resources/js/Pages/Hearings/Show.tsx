import { useState } from 'react'
import { Head, Link } from '@inertiajs/react'
import {
  CalendarX, Copy, Ellipsis, FileText, Gavel, Landmark, ListChecks, Pencil, Printer, Scale, ScrollText,
  TriangleAlert, User as UserIcon,
} from 'lucide-react'
import AppLayout from '@/Layouts/AppLayout'
import { Card, CardHead, Code } from '@/Components/dashboard/kit'
import { Marker, Masthead } from '@/Components/record/Masthead'
import { PartyChips } from '@/Components/record/PartiesLine'
import { Dropdown, MENU_ITEM_CLASS } from '@/Components/shell/Dropdown'
import { HearingLeaf, leafTone } from '@/Components/hearings/HearingLeaf'
import { CancelHearingDialog } from '@/Components/hearings/CancelHearingDialog'
import {
  DocumentsCard, FieldCard, NextCard, PlaceCard, PreviousCard, ReminderCard, SeriesCard, TasksCard, useResult,
} from '@/Components/hearings/SheetCards'
import { btn } from '@/Components/ui/buttonStyles'
import { useLookup } from '@/lib/lookups'
import { notify } from '@/lib/notify'
import { HEARING_PHASE } from '@/lib/statuses'
import { addDaysYmd, dayPeriod, daysAfterPreposition, formatDay, formatDayLong, formatDayShort, relativeDays } from '@/lib/format'
import { hearingLine } from '@/lib/hearings'
import { cn } from '@/lib/utils'
import type { PageProps } from '@/types/inertia'
import type {
  HearingAbilities, HearingDocument, HearingIdentity, HearingTask, NextHearing, PreviousHearing, SeriesItem,
} from '@/types/hearings'

interface Props extends PageProps {
  hearing: HearingIdentity
  can: HearingAbilities
  series: SeriesItem[]
  previous: PreviousHearing | null
  next: NextHearing | null
  /** `YYYY-MM-DD HH:mm`, office time. */
  now: string
  /** Absent without `tasks.view` — and so is the card. */
  tasks?: HearingTask[]
  /** Absent without `documents.view`. */
  documents?: HearingDocument[]
}

/**
 * «ورقة الجلسة» — one sitting, shaped by its phase: an upcoming one is
 * preparation, a passed one without minutes is an urgent action, a held one is
 * the official record, a cancelled one is read-only.
 */
export default function HearingShow({ hearing: h, can, series, previous, next, now, tasks, documents }: Props) {
  const types = useLookup('hearing_type')
  const caseTypes = useLookup('case_type')
  const [cancelling, setCancelling] = useState(false)

  const phase = h.phase
  const marker = HEARING_PHASE[phase]
  const c = h.case
  const today = now.slice(0, 10)
  const place = [h.court?.label, h.division].filter(Boolean).join(' — ')

  // «مهمة تحضير» falls due the day before the sitting — or today, if that has passed.
  const prepDue = addDaysYmd(h.date, -1) < today ? today : addDaysYmd(h.date, -1)
  const prepHref = can.createTask && c ? `/tasks/create?case_id=${c.id}&due_date=${prepDue}` : null

  async function copySheet() {
    const line = hearingLine([
      `جلسة ${types.label(h.type)}`, c?.number, formatDayLong(h.date), h.time, place || null,
    ])
    try {
      await navigator.clipboard.writeText(line)
      notify.success('نُسخت بيانات الجلسة')
    } catch {
      notify.error('تعذّر النسخ — حدّد النص وانسخه يدوياً')
    }
  }

  const actions = (() => {
    if (phase === 'upcoming') {
      return (
        <>
          {can.update && <Link href={`/hearings/${h.id}/edit`} className={btn('primary')}><Pencil aria-hidden="true" />تعديل الموعد</Link>}
          <Dropdown
            label="إجراءات أخرى على الجلسة"
            trigger={<Ellipsis className="size-4" aria-hidden="true" />}
            triggerClassName={btn('ghost', 'md', 'w-9 px-0')}
            panelClassName="min-w-[230px] p-1.5"
          >
            {(close) => (
              <>
                {prepHref && (
                  <Link role="menuitem" href={prepHref} className={MENU_ITEM_CLASS}>
                    <ListChecks className="size-4 text-subtle" aria-hidden="true" />مهمة تحضير لهذه الجلسة
                  </Link>
                )}
                <button type="button" role="menuitem" onClick={() => { close(); void copySheet() }} className={MENU_ITEM_CLASS}>
                  <Copy className="size-4 text-subtle" aria-hidden="true" />نسخ بيانات الجلسة
                </button>
                <button type="button" role="menuitem" onClick={() => { close(); window.print() }} className={MENU_ITEM_CLASS}>
                  <Printer className="size-4 text-subtle" aria-hidden="true" />طباعة ورقة الجلسة
                </button>
                {can.cancel && (
                  <>
                    <div role="separator" className="mx-1 my-1.5 h-px bg-line-2" />
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => { close(); setCancelling(true) }}
                      className={cn(MENU_ITEM_CLASS, 'text-danger hover:bg-danger-soft hover:text-danger focus-visible:bg-danger-soft focus-visible:text-danger')}
                    >
                      <CalendarX className="size-4" aria-hidden="true" />إلغاء الجلسة
                    </button>
                  </>
                )}
              </>
            )}
          </Dropdown>
        </>
      )
    }

    if (phase === 'missing') {
      return (
        <>
          {can.addMinutes && <Link href={`/hearings/${h.id}/minutes`} className={btn('gold')}><FileText aria-hidden="true" />تسجيل المحضر</Link>}
          {can.update && <Link href={`/hearings/${h.id}/edit`} className={btn('ghost')}><Pencil aria-hidden="true" />تعديل</Link>}
        </>
      )
    }

    if (phase === 'held') {
      return (
        <>
          {can.addMinutes && <Link href={`/hearings/${h.id}/minutes`} className={btn('gold')}><FileText aria-hidden="true" />تسجيل المحضر</Link>}
          {can.editMinutes && <Link href={`/hearings/${h.id}/minutes`} className={btn('ghost')}><Pencil aria-hidden="true" />تعديل المحضر</Link>}
          {h.minutes && <button type="button" onClick={() => window.print()} className={btn('ghost')}><Printer aria-hidden="true" />طباعة المحضر</button>}
          {can.update && <Link href={`/hearings/${h.id}/edit`} className={btn('ghost')}><Pencil aria-hidden="true" />تعديل الجلسة</Link>}
        </>
      )
    }

    return null
  })()

  const meta = [
    place ? { key: 'court', icon: <Landmark aria-hidden="true" />, text: place } : null,
    h.lawyer ? { key: 'lawyer', icon: <UserIcon aria-hidden="true" />, text: `المحامي الحاضر: ${h.lawyer.name}` } : null,
  ].filter((m): m is NonNullable<typeof m> => m !== null)

  return (
    <AppLayout title={c ? `جلسة ${c.number} · ${formatDayShort(h.date)}` : 'جلسة'}>
      <Head title={c ? `جلسة ${c.number} — ${formatDay(h.date)}` : 'جلسة'} />

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 px-4 pb-12 pt-4 sm:px-6 sm:pb-14 sm:pt-[22px]">
        <Masthead
          figure={<HearingLeaf date={h.date} time={h.time} tone={leafTone(phase)} />}
          eyebrow={(
            <>
              <span>جلسة {types.label(h.type)}</span>
              {c && <Code href={c.canView ? `/cases/${c.id}` : null}>{c.number}</Code>}
              {c && <span className="font-semibold text-muted">· {caseTypes.label(c.type)}</span>}
            </>
          )}
          title={c?.subject ?? 'جلسة'}
          lead={c?.client && <PartyChips ours={c.client} clientRole={c.client_role} parties={withoutClientRow(c.parties, c.client_role)} />}
          meta={meta}
          markers={(
            <>
              <Marker tone={marker.tone}>{marker.label}</Marker>
              {phase === 'upcoming' && (
                <Marker tone="gold">{relativeDays(h.days)} · <span dir="ltr">{h.time}</span> {dayPeriod(h.time)}</Marker>
              )}
            </>
          )}
          actions={actions}
        />

        {phase === 'missing' && (
          <div role="status" className="flex items-start gap-2.5 rounded-[10px] border border-danger-line bg-danger-soft px-3.5 py-3 text-[13px] text-danger">
            <TriangleAlert className="mt-px size-[18px] shrink-0" aria-hidden="true" />
            <div className="min-w-0 flex-1 leading-[1.8]">
              <b className="font-extrabold">
                {h.days === 0 ? 'انعقدت هذه الجلسة اليوم' : `انعقدت هذه الجلسة قبل ${daysAfterPreposition(h.days)}`} ولم يُسجَّل محضرها.
              </b>{' '}
              سجّل ما جرى ليتحدّث مسار القضية، وإن تأجّلت فجدوِل الجلسة التالية من النموذج نفسه
              {next ? '.' : ' — لا توجد بعدها جلسة مجدولة.'}
            </div>
          </div>
        )}

        {phase === 'cancelled' && (
          <div role="status" className="flex items-start gap-2.5 rounded-[10px] border border-line bg-line-2 px-3.5 py-3 text-[13px] text-ink-2">
            <CalendarX className="mt-px size-[18px] shrink-0" aria-hidden="true" />
            <div className="min-w-0 flex-1"><b>أُلغيت هذه الجلسة.</b> تبقى في سجل القضية للقراءة فقط، ولا يُرسل لها تذكير.</div>
          </div>
        )}

        <div className="grid grid-cols-1 items-start gap-4 min-[1200px]:grid-cols-[minmax(0,1.62fr)_minmax(0,1fr)]">
          <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
            {phase === 'upcoming' && (
              <>
                {tasks && (
                  <TasksCard
                    id="hs-prep"
                    title="التحضير للجلسة"
                    subtitle="مهام القضية المفتوحة حتى موعد الجلسة"
                    tasks={tasks.filter((t) => t.due <= h.date)}
                    prepHref={prepHref}
                    empty="لا مهام مفتوحة على القضية تستحق قبل الجلسة."
                  />
                )}
                {h.notes && (
                  <Card weight="soft" labelledBy="hs-notes">
                    <CardHead id="hs-notes" icon={<ScrollText className="size-4" />} title="ما المطلوب تحضيره" />
                    <p className="whitespace-pre-line px-4 py-3.5 text-[13.5px] leading-[1.95] text-ink">{h.notes}</p>
                  </Card>
                )}
                {previous && <PreviousCard previous={previous} />}
                {documents && <DocumentsCard documents={documents} />}
              </>
            )}

            {phase === 'missing' && (previous
              ? <PreviousCard previous={previous} actionLabel="الإجراء المطلوب" showAttendance />
              : <Card weight="soft" labelledBy="hs-first"><CardHead id="hs-first" icon={<Gavel className="size-4" />} title="أول جلسة في القضية" subtitle="لا جلسة منعقدة قبلها" /></Card>)}

            {phase === 'held' && (h.minutes ? <MinutesRecord minutes={h.minutes} /> : (
              <Card labelledBy="hs-nominutes">
                <CardHead id="hs-nominutes" tone="warning" icon={<FileText className="size-4" />} title="لم يُسجَّل محضر لهذه الجلسة" />
              </Card>
            ))}

            {phase === 'cancelled' && previous && <PreviousCard previous={previous} />}
          </div>

          <aside aria-label="مكان الجلسة وجلسات القضية" className="grid grid-cols-[minmax(0,1fr)] gap-4">
            {phase === 'missing' && tasks && <TasksCard id="hs-open" title="مهام مفتوحة على القضية" tasks={tasks} empty="لا مهام مفتوحة على القضية." />}
            {phase === 'held' && <NextCard next={next} minutesDate={h.minutes?.nextDate} minutesTime={h.minutes?.nextTime} />}
            {(phase === 'upcoming' || phase === 'cancelled') && <PlaceCard hearing={h} />}
            {phase === 'upcoming' && <ReminderCard reminder={h.reminder} now={now} />}
            {phase !== 'missing' && series.length > 0 && <SeriesCard series={series} />}
          </aside>
        </div>
      </div>

      {can.cancel && <CancelHearingDialog hearing={cancelling ? h : null} onClose={() => setCancelling(false)} />}
    </AppLayout>
  )
}

/**
 * The parties without our client's own row — the first party in the client's
 * role, the one CaseService::open() writes — which the cover shows as «موكّلنا».
 */
function withoutClientRow<P extends { role: string }>(parties: P[], clientRole: string): P[] {
  const own = parties.findIndex((p) => p.role === clientRole)
  return parties.filter((_, i) => i !== own)
}

/** «محضر الجلسة» — the official record: the result, the facts, the decision set apart, the next step. */
function MinutesRecord({ minutes: m }: { minutes: NonNullable<HearingIdentity['minutes']> }) {
  const attendance = useLookup('client_attendance')
  const result = useResult()(m.result)
  const ground: Record<string, string> = {
    info: 'bg-info-soft text-info', warning: 'bg-warning-soft text-warning', gold: 'bg-gold-50 text-gold-700',
    success: 'bg-success-soft text-success', danger: 'bg-danger-soft text-danger', neutral: 'bg-line-2 text-ink-2', navy: 'bg-navy-50 text-navy-700',
  }

  return (
    <Card labelledBy="hs-minutes">
      <CardHead
        id="hs-minutes"
        tone="gold"
        icon={<FileText className="size-4" />}
        title="محضر الجلسة"
        subtitle={m.recorded ? `سُجّل ${formatDayLong(m.recorded)}` : undefined}
      />
      <div className="grid gap-3 p-4">
        <div className={cn('flex flex-wrap items-center gap-x-[18px] gap-y-3 rounded-xl p-3.5', ground[result.tone])}>
          <span aria-hidden="true" className="grid size-[46px] shrink-0 place-items-center rounded-xl bg-white"><Scale className="size-[22px]" /></span>
          <div>
            <div className="text-[12px] opacity-80">نتيجة الجلسة</div>
            <div className="text-[17px] font-extrabold">{result.label}</div>
          </div>
          {m.attendance && (
            <span className="ms-auto rounded-[9px] bg-white px-3 py-1.5 text-[12.5px] text-ink-2">
              حضور الموكّل: <b>{attendance.label(m.attendance)}</b>
            </span>
          )}
        </div>
        {m.proceedings && <FieldCard icon={<ScrollText />} label="الوقائع">{m.proceedings}</FieldCard>}
        {m.decision && <FieldCard icon={<Gavel />} label="قرار المحكمة" strong>{m.decision}</FieldCard>}
        {m.nextAction && <FieldCard icon={<ListChecks />} label="الإجراء التالي">{m.nextAction}</FieldCard>}
      </div>
    </Card>
  )
}
