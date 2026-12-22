import { Deferred, Head, Link, router } from '@inertiajs/react'
import { motion } from 'framer-motion'
import {
  Briefcase, Pencil, Send, Check, Undo2, Ban, UserPlus, User as UserIcon, Building2,
  ScrollText, ArrowLeft, CheckCircle2, ListChecks, CalendarClock, AlarmClock, Plus,
  Inbox, History, MessageSquare, Paperclip, Hourglass, Stamp, Phone, Mail, XCircle,
  Scale, LayoutGrid, FolderOpen, SendHorizontal,
} from 'lucide-react'
import { useState } from 'react'
import AppLayout from '@/Layouts/AppLayout'
import { PageWrapper } from '@/Components/shared/PageWrapper'
import { Breadcrumb } from '@/Components/shared/Breadcrumb'
import {
  CARD, CARD_QUIET, T, BTN, STACK, RISE, PageShell, RecordMasthead, Marker,
  SectionLabel, KV, FieldCard, InfoNote, Meter, CopyValue, Empty,
  fmtDate, fmtDateTime,
} from '@/Components/shared/DetailKit'
import { ActionMenu, type MenuAction } from '@/Components/ui/ActionMenu'
import { useConfirm } from '@/Components/ui/ConfirmDialog'
import { AssignRequestDialog } from '@/Components/advisory/AssignRequestDialog'
import { RejectRequestDialog } from '@/Components/advisory/RejectRequestDialog'
import { AttachmentList } from '@/Components/advisory/AttachmentList'
import { CommentTimeline } from '@/Components/advisory/CommentTimeline'
import { TabStrip, TabSkeleton, useTabs, type TabDef } from '@/Components/advisory/TabStrip'
import { useLookup } from '@/lib/lookups'
import { requestStatus, requestDueRisk, isRequestFinal, REQUEST_SOURCE, taskProgress } from '@/lib/advisory'
import { taskStatus } from '@/lib/tasks'
import { fmtCalendar, DUE_TEXT_TONE } from '@/lib/dates'
import { reportError } from '@/lib/reportError'
import { cn } from '@/lib/utils'
import type {
  LegalRequest, LegalRequestAbilities, RequestAttachment, RequestComment, Task, User,
} from '@/types/models'
import type { PageProps } from '@/types/inertia'

interface ActivityRow {
  id:          string
  description: string
  causer_name: string
  properties:  Record<string, unknown>
  created_at:  string
}

interface Props extends PageProps {
  request:    LegalRequest & { tasks?: Task[] }
  progress:   { total: number; completed: number }
  /** Tab badges. From the immediate payload, never from the deferred arrays. */
  counts:     { comments: number; attachments: number }
  activities: ActivityRow[]
  can:        LegalRequestAbilities
  /** Empty unless the viewer may assign. */
  users:      Pick<User, 'id' | 'name'>[]
  /** Deferred — `undefined` until the follow-up request lands. */
  comments?:    RequestComment[]
  attachments?: RequestAttachment[]
}

type TabKey = 'overview' | 'tasks' | 'comments' | 'attachments' | 'activity'

export default function AdvisoryRequestShow({
  request, progress, counts, activities, can, users, comments, attachments,
}: Props) {
  const type     = useLookup('legal_request_type')
  const priority = useLookup('task_priority')
  const { confirm, confirmDialog } = useConfirm()

  const [assignOpen, setAssignOpen] = useState(false)
  const [rejectOpen, setRejectOpen] = useState(false)

  const status = requestStatus(request.status)
  const due    = requestDueRisk(request.due_date, request.status)
  const final  = isRequestFinal(request.status)
  const tasks  = request.tasks ?? []
  const pct    = taskProgress(progress.total, progress.completed)

  function move(status: string) {
    router.post(`/advisory/requests/${request.id}/transition`, { status }, { onError: reportError })
  }

  async function submitForReview() {
    const ok = await confirm({
      title: `إرسال الطلب ${request.request_number} للمراجعة الداخلية؟`,
      message: 'ينتقل الطلب إلى «بانتظار الاعتماد الداخلي». يمكن لصاحب صلاحية الاعتماد إنجازه أو إعادته إليك بسبب.',
      confirmLabel: 'إرسال للمراجعة',
      tone: 'gold',
    })
    if (ok) move('under_review')
  }

  async function approve() {
    const ok = await confirm({
      title: `اعتماد الطلب ${request.request_number}؟`,
      message: 'يُسجَّل اسمك وتاريخ الاعتماد على الطلب، وينتقل إلى «منجز».',
      confirmLabel: 'اعتماد وإنجاز',
      tone: 'gold',
    })
    if (ok) move('completed')
  }

  async function cancel() {
    const ok = await confirm({
      title: `إلغاء الطلب ${request.request_number}؟`,
      message: `«${request.subject}» — الإلغاء حالة نهائية: يبقى الطلب في السجل لكن لا يمكن تعديله أو متابعته بعدها.`,
      confirmLabel: 'إلغاء الطلب',
      tone: 'danger',
    })
    if (ok) move('cancelled')
  }

  async function sendToClient() {
    const ok = await confirm({
      title: `إرسال الطلب ${request.request_number} لاعتماد الشركة؟`,
      message: 'يصل إشعار إلى الشركة، وتراه في بوابتها لتعتمده أو تعيده بملاحظات. لن يظهر لها أي تعليق أو مرفق داخلي.',
      confirmLabel: 'إرسال لاعتماد الشركة',
      tone: 'gold',
    })
    if (ok) move('pending_client')
  }

  // One primary verb — whichever transition comes next for this state. The rest
  // step down to the menu, so the header never offers three competing actions.
  // sendToClient outranks approve: when a request needs the company's sign-off,
  // completing it internally is the wrong next step, not merely another one.
  const primary = can.sendToClient
    ? 'sendToClient'
    : can.approve ? 'approve' : can.submit ? 'submit' : can.assign && !request.assignee ? 'assign' : null

  const menu: MenuAction[] = [
    ...(can.assign && primary !== 'assign'
      ? [{
          key: 'assign',
          label: request.assignee ? 'إعادة إسناد الطلب' : 'إسناد الطلب',
          icon: <UserPlus className="size-4" />,
          onSelect: () => setAssignOpen(true),
        }]
      : []),
    ...(can.submit && primary !== 'submit'
      ? [{
          key: 'submit',
          label: 'إرسال للمراجعة الداخلية',
          icon: <Send className="size-4" />,
          onSelect: () => void submitForReview(),
        }]
      : []),
    // Only reachable from the menu when something outranked it as primary,
    // which today means never — kept so the action does not disappear if the
    // primary ladder changes.
    ...(can.sendToClient && primary !== 'sendToClient'
      ? [{
          key: 'send-client',
          label: 'إرسال لاعتماد الشركة',
          icon: <SendHorizontal className="size-4" />,
          onSelect: () => void sendToClient(),
        }]
      : []),
    ...(can.approve && primary !== 'approve'
      ? [{
          key: 'approve',
          label: 'اعتماد وإنجاز الطلب',
          icon: <Check className="size-4" />,
          onSelect: () => void approve(),
        }]
      : []),
    ...(can.update
      ? [{
          key: 'task',
          label: 'مهمة جديدة على هذا الطلب',
          icon: <ListChecks className="size-4" />,
          onSelect: () => router.visit(`/tasks/create?legal_request_id=${request.id}`),
        }]
      : []),
    // Deliberately NOT in the primary ladder, however available it is: the
    // primary slot names what comes next in the normal life of a request, and
    // becoming a case is the rare exit, not the expected one. It also opens a
    // form rather than firing a transition — the case needs a court and a
    // lawyer that this record does not carry.
    ...(can.convert
      ? [{
          key: 'convert',
          label: 'تحويل إلى قضية',
          icon: <Scale className="size-4" />,
          onSelect: () => router.visit(`/advisory/requests/${request.id}/convert`),
        }]
      : []),
    // A company has TWO files: the legal one (representatives, team, requests)
    // and the administrative one (registry, portal, cases). Send the operator to
    // the legal file when there is one and they may open it — that is the file
    // this request belongs to.
    ...(request.client && request.client.type === 'company' && can.viewCompany
      ? [{
          key: 'company',
          label: 'فتح الملف القانوني',
          icon: <Building2 className="size-4" />,
          onSelect: () => router.visit(`/advisory/companies/${request.client!.id}`),
        }]
      : []),
    ...(request.client
      ? [{
          key: 'client',
          label: 'فتح ملف العميل',
          icon: <FolderOpen className="size-4" />,
          onSelect: () => router.visit(`/clients/${request.client!.id}`),
        }]
      : []),
    // «إلغاء الطلب» is deliberately absent here: it sits in the header beside
    // «إرجاع للتنفيذ», on the same `can.cancel` the list rows use. Listing it in
    // both places would put one irreversible action behind two different
    // affordances, which is how an operator ends up clicking it by accident.
  ]

  // Counts come from the immediate `counts` prop, not from the deferred arrays:
  // a badge reading 0 while its data is in flight is worse than no badge.
  const tabs: TabDef<TabKey>[] = [
    { key: 'overview',    label: 'نظرة عامة', icon: <LayoutGrid className="size-4" /> },
    { key: 'tasks',       label: 'المهام',     icon: <ListChecks className="size-4" />,    count: progress.total },
    { key: 'comments',    label: 'التعليقات',  icon: <MessageSquare className="size-4" />, count: counts.comments },
    { key: 'attachments', label: 'المرفقات',   icon: <Paperclip className="size-4" />,     count: counts.attachments },
    { key: 'activity',    label: 'سجل النشاط', icon: <History className="size-4" />,       count: activities.length },
  ]

  const { tab, openTab } = useTabs<TabKey>(tabs, 'overview')

  return (
    <AppLayout>
      <Head title={`${request.request_number} — ${request.subject}`} />
      <PageWrapper>
        <PageShell>
          <Breadcrumb
            items={[
              { label: 'الرئيسية', href: '/dashboard' },
              { label: 'الطلبات القانونية', href: '/advisory/requests' },
              { label: request.request_number },
            ]}
          />

          <motion.div variants={STACK} initial="initial" animate="animate" className="space-y-5">

            {/* ── File cover ────────────────────────────────────────────── */}
            <motion.div variants={RISE}>
              <RecordMasthead
                icon={<Briefcase className="size-6" />}
                iconTone={!request.assignee || due.risk === 'overdue' ? T.danger : undefined}
                eyebrow={`طلب قانوني — ${type.label(request.type)}`}
                title={request.subject}
                meta={
                  <>
                    <span className="inline-flex items-center gap-1.5">
                      <Building2 className="size-3.5 text-[#8a94a6]" />
                      {request.client?.company_name || request.client?.name || '—'}
                    </span>
                    {request.contact && (
                      <span className="inline-flex items-center gap-1.5">
                        <UserIcon className="size-3.5 text-[#8a94a6]" />
                        {request.contact.name}
                        {request.contact.position ? ` — ${request.contact.position}` : ''}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1.5">
                      <Plus className="size-3.5 text-[#8a94a6]" />
                      {REQUEST_SOURCE[request.source] ?? request.source}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <CalendarClock className="size-3.5 text-[#8a94a6]" />
                      {fmtDate(request.created_at)}
                    </span>
                  </>
                }
                markers={
                  <>
                    <Marker tone={status.tone}>{status.label}</Marker>
                    <Marker tone={priority.tone(request.priority)}>
                      أولوية {priority.label(request.priority)}
                    </Marker>
                    {!request.assignee && <Marker tone={T.danger}>غير مُسنَد</Marker>}
                    {due.text && <Marker tone={due.tone}>{due.text}</Marker>}
                  </>
                }
                actions={
                  <>
                    {primary === 'assign' && (
                      <button type="button" onClick={() => setAssignOpen(true)} className={cn(BTN.gold, 'px-3.5 py-2 text-[13px]')}>
                        <UserPlus className="size-4" />
                        إسناد الطلب
                      </button>
                    )}
                    {primary === 'submit' && (
                      <button type="button" onClick={() => void submitForReview()} className={cn(BTN.gold, 'px-3.5 py-2 text-[13px]')}>
                        <Send className="size-4" />
                        إرسال للمراجعة
                      </button>
                    )}
                    {primary === 'approve' && (
                      <button type="button" onClick={() => void approve()} className={cn(BTN.gold, 'px-3.5 py-2 text-[13px]')}>
                        <Check className="size-4" />
                        اعتماد وإنجاز
                      </button>
                    )}
                    {primary === 'sendToClient' && (
                      <button type="button" onClick={() => void sendToClient()} className={cn(BTN.gold, 'px-3.5 py-2 text-[13px]')}>
                        <SendHorizontal className="size-4" />
                        إرسال لاعتماد الشركة
                      </button>
                    )}
                    {can.reject && (
                      <button type="button" onClick={() => setRejectOpen(true)} className={cn(BTN.ghost, 'px-3.5 py-2 text-[13px]')}>
                        <Undo2 className="size-4" />
                        إرجاع للتنفيذ
                      </button>
                    )}
                    {can.update && (
                      <Link href={`/advisory/requests/${request.id}/edit`} className={cn(BTN.ghost, 'px-3.5 py-2 text-[13px]')}>
                        <Pencil className="size-4" />
                        تعديل
                      </Link>
                    )}
                    {/* Same ability and same guard the list rows use: `can.cancel`
                        is granted only while the enum still allows the move to
                        `cancelled`, so a final request never offers it. Tinted
                        rather than solid — it is a way out, not the way on. */}
                    {can.cancel && (
                      <button
                        type="button"
                        onClick={() => void cancel()}
                        className={cn(
                          BTN.ghost,
                          'px-3.5 py-2 text-[13px] border-[#d24a4a]/30 text-[#d24a4a] hover:border-[#d24a4a]/50 hover:bg-[#fbe7e7] hover:text-[#d24a4a]',
                        )}
                      >
                        <Ban className="size-4" />
                        إلغاء الطلب
                      </button>
                    )}
                    <ActionMenu actions={menu} label="إجراءات أخرى على الطلب" />
                  </>
                }
              >
                {/* Registry strip — the four facts staff check before acting */}
                <div className="text-[11px] font-bold tracking-[0.08em] text-[#5b6677]">بيانات المتابعة</div>
                <div className="mt-3 grid gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="min-w-0">
                    <div className="mb-1 text-[11.5px] font-semibold text-[#5b6677]">رقم الطلب</div>
                    <CopyValue value={request.request_number} ariaLabel="رقم الطلب" />
                  </div>
                  <div className="min-w-0">
                    <div className="mb-1 text-[11.5px] font-semibold text-[#5b6677]">تاريخ الاستحقاق</div>
                    <div dir="ltr" className={cn('text-right text-[15px] tabular-nums', DUE_TEXT_TONE[due.risk])}>
                      {fmtCalendar(request.due_date)}
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="mb-1 text-[11.5px] font-semibold text-[#5b6677]">المدة المتوقعة</div>
                    <div className="text-[15px] font-semibold text-[#1c2434]">
                      {request.expected_days ? `${request.expected_days} يوم عمل` : <span className="text-[#c2c9d6]">—</span>}
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="mb-1 text-[11.5px] font-semibold text-[#5b6677]">المُسند إليه</div>
                    {request.assignee ? (
                      <div className="text-[15px] font-semibold text-[#1c2434]">{request.assignee.name}</div>
                    ) : (
                      <div className="text-[15px] font-semibold text-[#d24a4a]">لم يُسنَد بعد</div>
                    )}
                  </div>
                </div>
              </RecordMasthead>
            </motion.div>

            {/* ── Contextual banners — only when there is something to act on ─ */}
            {!request.assignee && !final && (
              <motion.div variants={RISE}>
                <InfoNote tone={T.danger} icon={<Inbox className="size-[18px]" />}>
                  هذا الطلب لم يُسنَد إلى أحد بعد، ولا يظهر في قائمة أي مستشار.
                  {can.assign
                    ? ' أسنده الآن ليبدأ التنفيذ ويصل الإشعار للمسؤول.'
                    : ' سيتولّى أحد أصحاب صلاحية الإسناد توزيعه.'}
                </InfoNote>
              </motion.div>
            )}
            {due.risk === 'overdue' && (
              <motion.div variants={RISE}>
                <InfoNote tone={T.danger} icon={<AlarmClock className="size-[18px]" />}>
                  {due.text} — تجاوز الطلب موعد استحقاقه ({fmtCalendar(request.due_date)}) دون إنجاز.
                </InfoNote>
              </motion.div>
            )}
            {request.rejection_reason && request.status === 'in_progress' && (
              <motion.div variants={RISE}>
                <InfoNote tone={T.warning} icon={<Undo2 className="size-[18px]" />}>
                  <span className="font-bold">أُعيد الطلب إلى التنفيذ.</span>{' '}
                  السبب: {request.rejection_reason}
                </InfoNote>
              </motion.div>
            )}
            {request.status === 'under_review' && (
              <motion.div variants={RISE}>
                <InfoNote tone={T.gold} icon={<Hourglass className="size-[18px]" />}>
                  الطلب بانتظار الاعتماد الداخلي.
                  {can.approve
                    ? ' يمكنك اعتماده وإنجازه، أو إرجاعه للتنفيذ مع بيان السبب.'
                    : ' سيراجعه صاحب صلاحية الاعتماد ويعتمده أو يعيده إليك.'}
                </InfoNote>
              </motion.div>
            )}
            {request.status === 'pending_client' && (
              <motion.div variants={RISE}>
                <InfoNote tone={T.warning} icon={<SendHorizontal className="size-[18px]" />}>
                  <span className="font-bold">الطلب عند الشركة الآن.</span>{' '}
                  ترى في بوابتها التعليقات والمرفقات المشتركة فقط، وستعتمده أو تعيده بملاحظات —
                  ويصلك إشعار فور ردّها. لا إجراء عليك حتى ذلك الحين.
                </InfoNote>
              </motion.div>
            )}
            {request.status === 'completed' && (
              <motion.div variants={RISE}>
                <InfoNote tone={T.success} icon={<CheckCircle2 className="size-[18px]" />}>
                  {/* `approved_by` is a foreign key on users, so a client
                      approval leaves it null while approved_at is set. The pair
                      is what says who signed it off — never invent a name. */}
                  اعتُمد الطلب وأُغلق
                  {request.approver
                    ? ` بواسطة ${request.approver.name}`
                    : request.requires_client_approval ? ' باعتماد الشركة' : ''}
                  {request.approved_at ? ` في ${fmtDateTime(request.approved_at)}` : ''}.
                </InfoNote>
              </motion.div>
            )}
            {request.status === 'cancelled' && (
              <motion.div variants={RISE}>
                <InfoNote tone={T.neutral} icon={<XCircle className="size-[18px]" />}>
                  أُلغي هذا الطلب. يبقى في السجل للمرجعية ولا يقبل أي تعديل أو انتقال.
                </InfoNote>
              </motion.div>
            )}
            {request.case && (
              <motion.div variants={RISE}>
                <InfoNote tone={T.info} icon={<Scale className="size-[18px]" />}>
                  تحوّل هذا الطلب إلى القضية{' '}
                  <Link href={`/cases/${request.case.id}`} dir="ltr" className="font-mono font-bold underline underline-offset-4">
                    {request.case.case_number}
                  </Link>.
                </InfoNote>
              </motion.div>
            )}

            {/* ── Tabs ─────────────────────────────────────────────────────── */}
            <motion.div variants={RISE} className={cn(CARD, 'overflow-hidden')}>
              {/* Was an inlined copy of this markup; TabStrip is where it was
                  extracted to for the company file, and useTabs derives the
                  URL whitelist from the tab list instead of hardcoding it —
                  which is why `?tab=comments` used to fall back silently. */}
              <TabStrip tabs={tabs} active={tab} onSelect={openTab} label="أقسام الطلب" />

              {tab === 'overview' && (
                <div className="grid grid-cols-1 gap-5 p-5 lg:grid-cols-3">
                  {/* Description leads — it is what the adviser actually reads */}
                  <div className="space-y-5 lg:col-span-2">
                    {request.description ? (
                      <FieldCard icon={<ScrollText className="size-4" />} label="وصف الطلب" accent={T.neutral}>
                        {request.description}
                      </FieldCard>
                    ) : (
                      <div className="rounded-xl border border-dashed border-[#e3e8f0] bg-[#fafbfd] px-4 py-6 text-center">
                        <p className="text-[13.5px] text-[#8a94a6]">لم يُضَف وصف لهذا الطلب.</p>
                        {can.update && (
                          <Link
                            href={`/advisory/requests/${request.id}/edit`}
                            className="mt-2 inline-flex items-center gap-1.5 rounded text-[13px] font-bold text-[#b8902a] underline-offset-4 transition-colors hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9a227]/40"
                          >
                            <Pencil className="size-3.5" />
                            إضافة وصف
                          </Link>
                        )}
                      </div>
                    )}

                    <div className="grid grid-cols-[repeat(auto-fit,minmax(190px,1fr))] gap-x-6 gap-y-5">
                      <KV label="نوع الطلب">{type.label(request.type)}</KV>
                      <KV label="الأولوية">{priority.label(request.priority)}</KV>
                      <KV label="الإدارة الطالبة">
                        {request.requesting_department || <span className="text-[#c2c9d6]">—</span>}
                      </KV>
                      <KV label="اعتماد الشركة">
                        {request.requires_client_approval ? 'مطلوب بعد الاعتماد الداخلي' : 'غير مطلوب'}
                      </KV>
                      <KV label="سجّل الطلب">{request.requester?.name ?? '—'}</KV>
                      <KV label="اعتمده">
                        {request.approver
                          ? <>{request.approver.name}{request.approved_at ? ` — ${fmtDate(request.approved_at)}` : ''}</>
                          : <span className="text-[#c2c9d6]">—</span>}
                      </KV>
                    </div>
                  </div>

                  {/* Margin — the company, and how much of the work is done */}
                  <div className="space-y-5 lg:col-span-1">
                    <div className={cn(CARD_QUIET, 'overflow-hidden')}>
                      <SectionLabel>تقدّم المهام</SectionLabel>
                      <div className="px-5 pb-5 pt-1">
                        {progress.total > 0 ? (
                          <>
                            <div className="mb-2 flex items-baseline justify-between">
                              <span className="text-[13px] text-[#5b6677]">
                                <span dir="ltr" className="font-bold tabular-nums text-[#16233f]">{progress.completed}</span>
                                {' من '}
                                <span dir="ltr" className="font-bold tabular-nums text-[#16233f]">{progress.total}</span>
                                {' منجزة'}
                              </span>
                              <span dir="ltr" className="text-[18px] font-extrabold tabular-nums text-[#1e2f54]">{pct}%</span>
                            </div>
                            <Meter value={progress.completed} max={progress.total} />
                          </>
                        ) : (
                          <p className="text-[13px] leading-relaxed text-[#5b6677]">
                            لا مهام على هذا الطلب بعد — النسبة تُحتسب تلقائياً من المهام المنجزة، فلا يمكن إدخالها يدوياً.
                          </p>
                        )}
                      </div>
                    </div>

                    <div className={cn(CARD_QUIET, 'overflow-hidden')}>
                      {/* An individual client has no representative standing
                          between them and the firm — do not imply one. */}
                      <SectionLabel>{request.client?.type === 'company' ? 'الشركة والممثل' : 'العميل'}</SectionLabel>
                      <div className="space-y-3 px-5 pb-5 pt-1">
                        {request.client ? (
                          <Link
                            href={can.viewCompany
                              ? `/advisory/companies/${request.client.id}`
                              : `/clients/${request.client.id}`}
                            className="group flex items-start gap-3 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9a227]/45"
                          >
                            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#16233f]/[0.05] text-[#27406f] transition-colors group-hover:bg-[#c9a227]/15 group-hover:text-[#b8902a]">
                              <Building2 className="size-5" />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-[13.5px] font-bold text-[#1c2434] transition-colors group-hover:text-[#b8902a]">
                                {request.client.company_name || request.client.name}
                              </span>
                              <span className="block text-[11.5px] text-[#8a94a6]">
                                {can.viewCompany ? 'فتح الملف القانوني' : 'فتح ملف العميل'}
                              </span>
                            </span>
                            <ArrowLeft className="mt-2.5 size-4 shrink-0 text-[#c2c9d6] transition-colors group-hover:text-[#b8902a]" />
                          </Link>
                        ) : (
                          <p className="text-[13px] text-[#8a94a6]">—</p>
                        )}

                        {request.contact && (
                          <div className="rounded-lg border border-[#e3e8f0] bg-white p-3">
                            <div className="text-[13px] font-bold text-[#1c2434]">{request.contact.name}</div>
                            {request.contact.position && (
                              <div className="mt-0.5 text-[11.5px] text-[#8a94a6]">{request.contact.position}</div>
                            )}
                            <div className="mt-2 space-y-1">
                              {request.contact.phone && (
                                <div className="flex items-center gap-1.5 text-[12px] text-[#5b6677]">
                                  <Phone className="size-3 shrink-0 text-[#a8b0be]" />
                                  <span dir="ltr">{request.contact.phone}</span>
                                </div>
                              )}
                              {request.contact.email && (
                                <div className="flex items-center gap-1.5 text-[12px] text-[#5b6677]">
                                  <Mail className="size-3 shrink-0 text-[#a8b0be]" />
                                  <span dir="ltr" className="truncate">{request.contact.email}</span>
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {tab === 'tasks' && (
                <div className="p-5">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <p className="text-[13px] text-[#5b6677]">
                      المهام المرتبطة بهذا الطلب. تقدّم الطلب محسوب منها مباشرةً.
                    </p>
                    {can.update && (
                      <Link href={`/tasks/create?legal_request_id=${request.id}`} className={cn(BTN.ghost, 'px-3.5 py-2 text-[13px]')}>
                        <Plus className="size-4" />
                        مهمة جديدة
                      </Link>
                    )}
                  </div>

                  {tasks.length === 0 ? (
                    <Empty
                      icon={<ListChecks className="size-7" />}
                      title="لا مهام على هذا الطلب"
                      description="قسّم العمل إلى مهام مُسنَدة بمواعيد استحقاق، وسيُحتسب تقدّم الطلب منها تلقائياً."
                    />
                  ) : (
                    <div className="overflow-x-auto rounded-xl border border-[#e3e8f0]">
                      <table className="w-full text-right">
                        <thead>
                          <tr className="border-b border-[#e3e8f0] bg-[#f7f9fc] text-[12px] text-[#8a94a6]">
                            <th scope="col" className="px-4 py-2.5 font-semibold">المهمة</th>
                            <th scope="col" className="px-3 py-2.5 font-semibold">المسؤول</th>
                            <th scope="col" className="px-3 py-2.5 font-semibold">الحالة</th>
                            <th scope="col" className="px-4 py-2.5 font-semibold">الاستحقاق</th>
                          </tr>
                        </thead>
                        <tbody>
                          {tasks.map((t) => (
                            <tr key={t.id} className="border-b border-[#eef1f6] last:border-0 hover:bg-[#f9fbfd]">
                              <td className="px-4 py-3">
                                <Link
                                  href={`/tasks/${t.id}`}
                                  className="block max-w-[320px] truncate rounded text-[13.5px] font-semibold text-[#1c2434] transition-colors hover:text-[#b8902a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9a227]/45"
                                >
                                  {t.title}
                                </Link>
                              </td>
                              <td className="px-3 py-3 text-[13px] text-[#5b6677]">{t.assignee?.name ?? '—'}</td>
                              <td className="whitespace-nowrap px-3 py-3">
                                <span className={cn('inline-flex items-center rounded-full px-2.5 py-1 text-[12px] font-bold', taskStatus(t.status).tone)}>
                                  {taskStatus(t.status).label}
                                </span>
                              </td>
                              <td className="whitespace-nowrap px-4 py-3">
                                <span dir="ltr" className="block text-right text-[13px] tabular-nums text-[#1c2434]">
                                  {fmtCalendar(t.due_date, { year: 'numeric', month: 'short', day: 'numeric' })}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* Deferred (§2.2): the first paint already carries seven relations
                  and the activity feed, and most readers open neither of these.
                  One group, so both land in a single follow-up request. */}
              {tab === 'comments' && (
                <Deferred data={['comments', 'attachments']} fallback={<TabSkeleton rows={3} />}>
                  <CommentTimeline
                    comments={comments ?? []}
                    postUrl={`/advisory/requests/${request.id}/comments`}
                    canComment={can.comment ?? false}
                    canInternal={can.commentInternal ?? false}
                    internalOnly={can.comment === true && can.commentPublic === false}
                    emptyHint="التعليق العادي تراه الشركة في بوابتها؛ والملاحظة الداخلية لا تصلها إطلاقاً."
                  />
                </Deferred>
              )}

              {tab === 'attachments' && (
                <Deferred data={['comments', 'attachments']} fallback={<TabSkeleton rows={3} />}>
                  <AttachmentList
                    attachments={attachments ?? []}
                    uploadUrl={`/advisory/requests/${request.id}/attachments`}
                    manageBase={`/advisory/requests/${request.id}/attachments`}
                    canUpload={can.attach ?? false}
                    canManage={can.manageAttachments ?? false}
                    canShare={can.shareAttachments ?? can.manageAttachments ?? false}
                    emptyHint="الملف المرفوع هنا داخلي افتراضياً — شاركه صراحةً ليظهر للشركة في بوابتها."
                  />
                </Deferred>
              )}

              {tab === 'activity' && (
                <div className="p-5">
                  {activities.length === 0 ? (
                    <Empty
                      icon={<History className="size-7" />}
                      title="لا سجل نشاط بعد"
                      description="يُسجَّل هنا كل تعديل على الطلب مع اسم من قام به ووقته."
                    />
                  ) : (
                    <ol className="space-y-3">
                      {activities.map((a) => (
                        <li key={a.id} className="flex items-start gap-3 rounded-lg border border-[#eef1f6] bg-[#fafbfd] p-3">
                          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[#16233f]/[0.06] text-[#27406f]">
                            <Stamp className="size-4" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="text-[13.5px] font-semibold text-[#1c2434]">{a.description}</div>
                            <div className="mt-0.5 text-[11.5px] text-[#8a94a6]">
                              {a.causer_name} — <span dir="ltr">{fmtDateTime(a.created_at)}</span>
                            </div>
                          </div>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              )}
            </motion.div>
          </motion.div>
        </PageShell>
      </PageWrapper>

      <AssignRequestDialog
        target={assignOpen ? request : null}
        advisers={users}
        onClose={() => setAssignOpen(false)}
      />
      <RejectRequestDialog
        target={rejectOpen ? request : null}
        onClose={() => setRejectOpen(false)}
      />
      {confirmDialog}
    </AppLayout>
  )
}
