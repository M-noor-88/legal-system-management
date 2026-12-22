import { useRef, useState } from 'react'
import { Deferred, Head, Link } from '@inertiajs/react'
import {
  Archive, Briefcase, CalendarClock, CalendarDays, CalendarPlus, CircleCheck, Ellipsis, ExternalLink, FolderOpen, Gavel,
  History, Landmark, LayoutDashboard, ListChecks, MessageSquare, Pencil, Printer, Scale, ScrollText, Upload,
  User as UserIcon, UserCheck, UserPlus, Users,
} from 'lucide-react'
import AppLayout from '@/Layouts/AppLayout'
import { Card, CardHead, Code } from '@/Components/dashboard/kit'
import { CopyButton, Marker, Masthead } from '@/Components/record/Masthead'
import { PartyChips } from '@/Components/record/PartiesLine'
import { StatusStrip, type StripCell } from '@/Components/record/StatusStrip'
import { PanelSkeleton, RecordPanel, RecordTabs, type RecordTab } from '@/Components/record/RecordTabs'
import { useTabs, type TabDef } from '@/Components/advisory/TabStrip'
import { Dropdown, MENU_ITEM_CLASS } from '@/Components/shell/Dropdown'
import { CaseTimeline } from '@/Components/cases/CaseTimeline'
import { FeesCard, LastNoteCard, PartiesCard, TeamCard } from '@/Components/cases/CaseSide'
import { CaseHearingsTab } from '@/Components/cases/CaseHearingsTab'
import { CaseTasksTab } from '@/Components/cases/CaseTasksTab'
import { CasePartiesTab, PartyDialog } from '@/Components/cases/CasePartiesTab'
import { CaseDocumentsTab } from '@/Components/cases/CaseDocumentsTab'
import { CaseNotesTab } from '@/Components/cases/CaseNotesTab'
import { CaseTeamTab, TeamDialog } from '@/Components/cases/CaseTeamTab'
import { CaseLogTab } from '@/Components/cases/CaseLogTab'
import { CloseCaseDialog } from '@/Components/cases/CloseCaseDialog'
import { btn } from '@/Components/ui/buttonStyles'
import { useLookup } from '@/lib/lookups'
import { caseOutcome, caseStatus, hearingResultTone, taskStatus } from '@/lib/statuses'
import { dayPeriod, formatDay, formatWeekdayDay, relativeDays } from '@/lib/format'
import { caseStanding, nextTask, reminderText } from '@/lib/cases'
import { cn } from '@/lib/utils'
import type { PageProps } from '@/types/inertia'
import type {
  CaseAbilities, CaseDocumentRow, CaseFees, CaseFileSummary, CaseHearing, CaseIdentity, CaseLogEntry, CaseNoteRow,
  CasePartyRow, CaseTask, CaseTeamRow,
} from '@/types/cases'

interface Props extends PageProps {
  case: CaseIdentity
  summary: CaseFileSummary
  can: CaseAbilities
  parties: CasePartyRow[]
  notes: CaseNoteRow[]
  team: CaseTeamRow[]
  /** Absent without `hearings.view` — and so is the tab. */
  hearings?: CaseHearing[]
  /** Absent without `tasks.view`. */
  tasks?: CaseTask[]
  /** Absent without `documents.view`. */
  documents?: CaseDocumentRow[]
  /** Absent without office-wide finance (FIN-04). */
  fees?: CaseFees
  /** Present for a viewer who may manage the team. */
  teamCandidates?: { id: string; name: string }[]
  /** Deferred (`audit`) — undefined while in flight. */
  activities?: CaseLogEntry[]
  /** For a viewer who may close an open case: the upcoming sittings closing cancels. */
  upcomingHearings?: number | null
}

type TabKey = 'summary' | 'hearings' | 'tasks' | 'parties' | 'documents' | 'notes' | 'team' | 'log'

/** The closed band takes its outcome's colour: the ground soft, the headline and icon strong. */
const OUTCOME_BAND: Record<string, { ground: string; text: string }> = {
  success: { ground: 'bg-success-soft', text: 'text-success' },
  danger:  { ground: 'bg-danger-soft',  text: 'text-danger' },
  info:    { ground: 'bg-info-soft',    text: 'text-info' },
}

export default function CaseShow({
  case: c, summary, can, parties, notes, team, hearings, tasks, documents, fees, teamCandidates, activities, upcomingHearings,
}: Props) {
  const types = useLookup('case_type')
  const hearingTypes = useLookup('hearing_type')
  const results = useLookup('hearing_result')

  const boxRef = useRef<HTMLDivElement>(null)
  const composerRef = useRef<HTMLTextAreaElement>(null)
  const [partyDialog, setPartyDialog] = useState<{ open: boolean; party: CasePartyRow | null }>({ open: false, party: null })
  const [teamOpen, setTeamOpen] = useState(false)
  const [closing, setClosing] = useState(false)

  const counts = summary.counts
  const standing = hearings ? caseStanding(hearings, summary.now) : null
  const task = tasks ? nextTask(tasks) : null
  const status = caseStatus(c.status)
  const outcome = caseOutcome(c.outcome)
  const members = team.filter((m) => m.user && m.user.id !== c.lawyer?.id)

  const tabs: (RecordTab<TabKey> & TabDef<TabKey>)[] = [
    { key: 'summary', label: 'الملخص', icon: <LayoutDashboard aria-hidden="true" /> },
    ...(hearings ? [{
      key: 'hearings' as const, label: 'الجلسات', icon: <Gavel aria-hidden="true" />,
      count: counts.hearings ?? 0, danger: (standing?.missed.length ?? 0) > 0 && c.open,
    }] : []),
    ...(counts.tasks ? [{ key: 'tasks' as const, label: 'المهام', icon: <ListChecks aria-hidden="true" />, count: counts.tasks.open + counts.tasks.done }] : []),
    { key: 'parties', label: 'الأطراف', icon: <Users aria-hidden="true" />, count: counts.parties },
    ...(documents ? [{ key: 'documents' as const, label: 'المستندات', icon: <FolderOpen aria-hidden="true" />, count: counts.documents ?? 0 }] : []),
    { key: 'notes', label: 'الملاحظات', icon: <MessageSquare aria-hidden="true" />, count: counts.notes },
    { key: 'team', label: 'الفريق', icon: <UserCheck aria-hidden="true" />, count: members.length + (c.lawyer ? 1 : 0) },
    { key: 'log', label: 'السجل', icon: <History aria-hidden="true" /> },
  ]
  const { tab, openTab } = useTabs<TabKey>(tabs, 'summary')

  /** Open a tab and bring the tab box into view — the cover's menu jumps here. */
  function go(next: TabKey, then?: () => void) {
    openTab(next)
    window.setTimeout(() => {
      boxRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
      then?.()
    }, 60)
  }

  /** The cover and the summary, on paper — the summary tab first, then the dialog. */
  function printSummary() {
    openTab('summary')
    window.setTimeout(() => window.print(), 120)
  }

  const place = [c.court, c.division].filter(Boolean).join(' — ')
  const meta = [
    place ? { key: 'court', icon: <Landmark aria-hidden="true" />, text: place } : null,
    c.lawyer ? { key: 'lawyer', icon: <UserIcon aria-hidden="true" />, text: `المحامي المسؤول: ${c.lawyer.name}` } : null,
    c.filed ? { key: 'filed', icon: <CalendarDays aria-hidden="true" />, text: `تاريخ القيد ${formatDay(c.filed)}` } : null,
  ].filter((m): m is NonNullable<typeof m> => m !== null)

  const strip: StripCell[] = []
  if (c.open && standing) {
    const { next, missed, last } = standing
    strip.push(next ? {
      key: 'next', icon: <CalendarClock />, tone: 'gold', label: 'الجلسة القادمة',
      value: <>{formatWeekdayDay(next.date)} · <span dir="ltr">{next.time}</span> {dayPeriod(next.time)}</>,
      sub: [hearingTypes.label(next.type), relativeDays(next.days), reminderText(next.reminder)].join(' · '),
    } : {
      key: 'next', icon: <CalendarClock />, tone: missed.length ? 'danger' : 'neutral', label: 'الجلسة القادمة',
      value: 'لم تُجدول بعد',
      sub: missed.length ? `جلسة ${formatWeekdayDay(missed[0].date)} بانتظار محضرها` : undefined,
    })
    strip.push(last ? {
      key: 'last', icon: <Gavel />, tone: hearingResultTone(last.minutes?.result), label: `آخر جلسة — ${formatWeekdayDay(last.date)}`,
      value: last.minutes?.result ? results.label(last.minutes.result) : 'منعقدة',
      sub: last.minutes?.decision ?? undefined,
    } : {
      key: 'last', icon: <Gavel />, tone: 'neutral', label: 'آخر جلسة',
      value: 'لم تُعقد جلسات بعد',
      sub: c.filed ? `قُيّدت في ${formatDay(c.filed)}` : undefined,
    })
  }
  if (c.open && (standing || task)) {
    strip.push({
      key: 'action', icon: <ListChecks />, tone: 'info', label: 'الإجراء التالي',
      value: standing?.last?.minutes?.nextAction ?? task?.title ?? 'لم يُحدَّد',
      sub: task
        ? `مهمة ${taskStatus(task.status).label}${task.assignee ? ` لدى ${task.assignee}` : ''} · تستحق ${formatWeekdayDay(task.due)}`
        : undefined,
    })
  }

  const judgment = standing?.judgment ?? null
  const outcomeTone = outcome ? OUTCOME_BAND[outcome.tone] ?? OUTCOME_BAND.success : OUTCOME_BAND.success
  const ourParties = parties.filter((p) => !p.isClient).map((p) => ({ name: p.name, role: p.role }))
  const candidates = (teamCandidates ?? []).filter((u) => u.id !== c.lawyer?.id && !members.some((m) => m.user?.id === u.id))

  return (
    <AppLayout title={c.number}>
      <Head title={`القضية ${c.number}`} />

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 px-4 pb-12 pt-4 sm:px-6 sm:pb-14 sm:pt-[22px]">
        <Masthead
          icon={c.open ? <Scale /> : <Archive />}
          iconTone={c.open ? 'navy' : 'neutral'}
          eyebrow={(
            <>
              <span className="inline-flex items-center gap-1"><Code>{c.number}</Code><CopyButton value={c.number} label="رقم القضية" /></span>
              <span>ملف قضية · {types.label(c.type)}</span>
              {c.najizNumber && (
                <span className="inline-flex items-center gap-1 font-semibold text-muted">
                  ناجز <span dir="ltr" className="font-mono text-ink-2">{c.najizNumber}</span>
                  <CopyButton value={c.najizNumber} label="رقم ناجز" />
                </span>
              )}
              {c.origin && (c.origin.canView ? (
                <Link href={`/advisory/requests/${c.origin.id}`} title={c.origin.subject} className="inline-flex items-center gap-1 rounded-full border border-gold-100 bg-gold-50 px-[7px] text-[11px] leading-[18px] hover:border-gold-500">
                  <Briefcase className="size-3" aria-hidden="true" />نشأت من <span dir="ltr" className="font-mono">{c.origin.number}</span>
                </Link>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full border border-gold-100 bg-gold-50 px-[7px] text-[11px] leading-[18px]">
                  <Briefcase className="size-3" aria-hidden="true" />نشأت من طلب قانوني
                </span>
              ))}
            </>
          )}
          title={c.subject}
          lead={c.client && <PartyChips ours={c.client.name} clientRole={c.client_role} parties={ourParties} />}
          meta={meta}
          markers={(
            <>
              <Marker tone={status.tone}>{status.label}</Marker>
              {!c.open && outcome && <Marker tone={outcome.tone}>{outcome.label}</Marker>}
            </>
          )}
          actions={c.open ? (
            <>
              {can.addHearing && (
                <Link href={`/hearings/create?case_id=${c.id}`} className={btn('primary')}><CalendarPlus aria-hidden="true" />جدولة جلسة</Link>
              )}
              {can.addTask && (
                <Link href={`/tasks/create?case_id=${c.id}`} className={btn('ghost')}><ListChecks aria-hidden="true" />مهمة</Link>
              )}
              {can.update && (
                <Link href={`/cases/${c.id}/edit`} className={btn('ghost')}><Pencil aria-hidden="true" />تعديل</Link>
              )}
              <Dropdown
                label="إجراءات أخرى على القضية"
                trigger={<Ellipsis className="size-4" aria-hidden="true" />}
                triggerClassName={btn('ghost', 'md', 'w-9 px-0')}
                panelClassName="min-w-[230px] p-1.5"
              >
                {(close) => (
                  <>
                    {can.uploadDocument && (
                      <button type="button" role="menuitem" onClick={() => { close(); go('documents') }} className={MENU_ITEM_CLASS}>
                        <Upload className="size-4 text-subtle" aria-hidden="true" />رفع مستند
                      </button>
                    )}
                    {can.addParty && (
                      <button type="button" role="menuitem" onClick={() => { close(); setPartyDialog({ open: true, party: null }) }} className={MENU_ITEM_CLASS}>
                        <UserPlus className="size-4 text-subtle" aria-hidden="true" />إضافة طرف
                      </button>
                    )}
                    {can.addNote && (
                      <button type="button" role="menuitem" onClick={() => { close(); go('notes', () => composerRef.current?.focus()) }} className={MENU_ITEM_CLASS}>
                        <MessageSquare className="size-4 text-subtle" aria-hidden="true" />إضافة ملاحظة
                      </button>
                    )}
                    {c.najizUrl && (
                      <a role="menuitem" href={c.najizUrl} target="_blank" rel="noopener noreferrer" className={MENU_ITEM_CLASS}>
                        <ExternalLink className="size-4 text-subtle" aria-hidden="true" />فتح في ناجز
                      </a>
                    )}
                    <button type="button" role="menuitem" onClick={() => { close(); printSummary() }} className={MENU_ITEM_CLASS}>
                      <Printer className="size-4 text-subtle" aria-hidden="true" />طباعة ملخص القضية
                    </button>
                    {can.close && (
                      <>
                        <div role="separator" className="mx-1 my-1.5 h-px bg-line-2" />
                        <button type="button" role="menuitem" onClick={() => { close(); setClosing(true) }} className={cn(MENU_ITEM_CLASS, 'text-danger hover:bg-danger-soft hover:text-danger focus-visible:bg-danger-soft focus-visible:text-danger')}>
                          <Archive className="size-4" aria-hidden="true" />إغلاق القضية
                        </button>
                      </>
                    )}
                  </>
                )}
              </Dropdown>
            </>
          ) : (
            <button type="button" onClick={printSummary} className={btn('ghost')}><Printer aria-hidden="true" />طباعة الملخص</button>
          )}
        >
          {!c.open && outcome && (
            <div className={cn('flex items-start gap-3.5 border-t border-line-2 py-3.5 pe-5 ps-6', outcomeTone.ground)}>
              <span aria-hidden="true" className={cn('grid size-[38px] shrink-0 place-items-center rounded-[10px] bg-white [&>svg]:size-[18px]', outcomeTone.text)}><CircleCheck /></span>
              <div className="min-w-0 text-[13px] leading-[1.85] text-ink">
                <div className={cn('font-bold', outcomeTone.text)}>{c.closed ? `أُغلقت في ${formatDay(c.closed)}` : 'أُغلقت'} بالنتيجة: {outcome.label}</div>
                {judgment?.minutes?.decision && (
                  <div>الحكم في جلسة {formatWeekdayDay(judgment.date)}: <b>{judgment.minutes.decision}</b></div>
                )}
                {c.closingNote && <div className="text-muted">ملاحظة الإغلاق: {c.closingNote}</div>}
              </div>
            </div>
          )}
        </Masthead>

        {strip.length > 0 && <StatusStrip label="موقف القضية الآن" cells={strip} />}

        <div ref={boxRef} className="scroll-mt-20 rounded-xl border border-line bg-white shadow-card">
          <div className="print:hidden">
            <RecordTabs label="أقسام ملف القضية" tabs={tabs} active={tab} onSelect={openTab} />
          </div>

          {tab === 'summary' && (
            <RecordPanel tab="summary">
              <div className="grid grid-cols-1 items-start gap-4 min-[1200px]:grid-cols-[minmax(0,1.62fr)_minmax(0,1fr)]">
                <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
                  <CaseTimeline
                    hearings={hearings}
                    tasks={tasks}
                    notes={notes}
                    documents={documents}
                    filed={c.filed}
                    openedBy={c.openedBy}
                    now={summary.now}
                    court={c.court}
                  />
                  {c.description && (
                    <Card weight="soft" labelledBy="cf-desc">
                      <CardHead id="cf-desc" icon={<ScrollText className="size-4" />} title="وصف القضية" />
                      <p className="whitespace-pre-line px-4 py-3.5 text-[13.5px] leading-[1.95] text-ink">{c.description}</p>
                    </Card>
                  )}
                </div>
                <aside className="grid grid-cols-[minmax(0,1fr)] gap-4" aria-label="أطراف القضية وفريقها">
                  <PartiesCard c={c} parties={parties} onAllParties={() => go('parties')} />
                  {fees && <FeesCard fees={fees} canRegisterReceipt={can.registerReceipt} />}
                  <TeamCard lawyer={c.lawyer} team={team} />
                  {notes[0] && <LastNoteCard note={notes[0]} onAll={() => go('notes')} />}
                </aside>
              </div>
            </RecordPanel>
          )}

          {tab === 'hearings' && hearings && (
            <RecordPanel tab="hearings" flush>
              <CaseHearingsTab caseId={c.id} hearings={hearings} now={summary.now} canSchedule={can.addHearing} />
            </RecordPanel>
          )}

          {tab === 'tasks' && tasks && (
            <RecordPanel tab="tasks" flush>
              <CaseTasksTab caseId={c.id} tasks={tasks} canCreate={can.addTask} />
            </RecordPanel>
          )}

          {tab === 'parties' && (
            <RecordPanel tab="parties" flush>
              <CasePartiesTab
                caseId={c.id}
                parties={parties}
                canManage={can.addParty}
                onAdd={() => setPartyDialog({ open: true, party: null })}
                onEdit={(party) => setPartyDialog({ open: true, party })}
              />
            </RecordPanel>
          )}

          {tab === 'documents' && documents && (
            <RecordPanel tab="documents">
              <CaseDocumentsTab caseId={c.id} documents={documents} canUpload={can.uploadDocument} canShare={can.toggleShare} />
            </RecordPanel>
          )}

          {tab === 'notes' && (
            <RecordPanel tab="notes" flush>
              <CaseNotesTab ref={composerRef} caseId={c.id} notes={notes} canAdd={can.addNote} />
            </RecordPanel>
          )}

          {tab === 'team' && (
            <RecordPanel tab="team" flush>
              <CaseTeamTab caseId={c.id} lawyer={c.lawyer} team={team} canManage={can.manageTeam} onAdd={() => setTeamOpen(true)} />
            </RecordPanel>
          )}

          {tab === 'log' && (
            <RecordPanel tab="log" flush>
              <Deferred data="activities" fallback={<PanelSkeleton rows={3} />}>
                <CaseLogTab entries={activities ?? []} />
              </Deferred>
            </RecordPanel>
          )}
        </div>
      </div>

      {can.addParty && (
        <PartyDialog
          caseId={c.id}
          party={partyDialog.party}
          open={partyDialog.open}
          onClose={() => setPartyDialog((d) => ({ ...d, open: false }))}
        />
      )}
      {can.manageTeam && <TeamDialog caseId={c.id} open={teamOpen} onClose={() => setTeamOpen(false)} candidates={candidates} />}
      {can.close && (
        <CloseCaseDialog caseId={c.id} number={c.number} open={closing} onClose={() => setClosing(false)} scheduled={standing?.next ?? null} upcoming={upcomingHearings ?? null} />
      )}
    </AppLayout>
  )
}
