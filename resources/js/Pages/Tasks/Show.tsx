import { Head, Link, router } from '@inertiajs/react'
import { motion } from 'framer-motion'
import {
  CheckSquare, Pencil, Check, Play, Trash2, User as UserIcon, Bell, BellRing,
  ScrollText, ArrowLeft, CheckCircle2, ListChecks, Scale, CalendarClock,
  AlarmClock, Plus, Archive, Briefcase,
} from 'lucide-react'
import AppLayout from '@/Layouts/AppLayout'
import { PageWrapper } from '@/Components/shared/PageWrapper'
import { Breadcrumb } from '@/Components/shared/Breadcrumb'
import {
  CARD, CARD_QUIET, T, BTN, STACK, RISE, FADE, PageShell, RecordMasthead, Marker,
  SectionLabel, CardHead, KV, FieldCard, InfoNote, fmtDate, fmtDateTime,
} from '@/Components/shared/DetailKit'
import { ActionMenu, type MenuAction } from '@/Components/ui/ActionMenu'
import { useConfirm } from '@/Components/ui/ConfirmDialog'
import { useLookup } from '@/lib/lookups'
import { taskStatus, dueRisk, DUE_TEXT_TONE, isTaskClosed } from '@/lib/tasks'
import { reminderLabel } from '@/lib/reminders'
import { fmtCalendar, addCalendarDays } from '@/lib/dates'
import { reportError } from '@/lib/reportError'
import { cn } from '@/lib/utils'
import type { Task } from '@/types/models'
import type { PageProps } from '@/types/inertia'

interface Props extends PageProps {
  task:        Task
  canUpdate:   boolean
  /** Permission *and* state — the server already checked the task is `new`. */
  canStart:    boolean
  canComplete: boolean
  canDelete:   boolean
}

export default function TaskShow({ task, canUpdate, canStart, canComplete, canDelete }: Props) {
  const priority = useLookup('task_priority')
  const { confirm, confirmDialog } = useConfirm()

  const assignee     = task.assignee
  const creator      = task.creator
  const legalCase    = task.case
  const legalRequest = task.legal_request

  const closed = isTaskClosed(task.status)
  const status = taskStatus(task.status)
  const due    = dueRisk(task.due_date, task.status)

  // When the reminder fires (or would have). Subtracted in calendar space, so
  // it never drifts a day across timezones.
  const reminderDate = addCalendarDays(task.due_date, -task.reminder_days)

  function handleStart() {
    // No confirm: starting work is reversible by editing and costs nothing.
    router.post(`/tasks/${task.id}/start`, {}, { onError: reportError })
  }

  async function handleComplete() {
    const ok = await confirm({
      title: `تأكيد إنجاز «${task.title}»؟`,
      message: 'ستُنقل المهمة إلى حالة «مكتملة» ويتوقف تذكيرها.',
      confirmLabel: 'إنجاز المهمة',
      tone: 'gold',
    })
    if (ok) router.post(`/tasks/${task.id}/complete`, {}, { onError: reportError })
  }

  async function handleDelete() {
    const ok = await confirm({
      title: `حذف المهمة «${task.title}»؟`,
      message: 'يُحذف سجل المهمة نهائياً ولا يمكن التراجع. لن تتأثر القضية المرتبطة بها.',
      confirmLabel: 'حذف المهمة',
      tone: 'danger',
    })
    if (ok) router.delete(`/tasks/${task.id}`, { onError: reportError })
  }

  const menu: MenuAction[] = [
    ...(legalCase
      ? [{
          key: 'case',
          label: `فتح القضية ${legalCase.case_number}`,
          icon: <Scale className="size-4" />,
          onSelect: () => router.visit(`/cases/${legalCase.id}`),
        }]
      : []),
    ...(legalRequest
      ? [{
          key: 'request',
          label: `فتح الطلب ${legalRequest.request_number}`,
          icon: <Briefcase className="size-4" />,
          onSelect: () => router.visit(`/advisory/requests/${legalRequest.id}`),
        }]
      : []),
    ...(canUpdate && closed
      ? [{
          key: 'edit',
          label: 'تعديل المهمة',
          icon: <Pencil className="size-4" />,
          onSelect: () => router.visit(`/tasks/${task.id}/edit`),
        }]
      : []),
    ...(canDelete
      ? [{
          key: 'delete',
          label: 'حذف المهمة',
          icon: <Trash2 className="size-4" />,
          danger: true,
          onSelect: () => void handleDelete(),
        }]
      : []),
  ]

  return (
    <AppLayout>
      <Head title={task.title} />
      <PageWrapper>
        <PageShell>
          <Breadcrumb
            items={[
              { label: 'الرئيسية', href: '/dashboard' },
              { label: 'المهام', href: '/tasks' },
              { label: task.title },
            ]}
          />

          <motion.div variants={STACK} initial="initial" animate="animate" className="space-y-5">

            {/* ── File cover ────────────────────────────────────────────── */}
            <motion.div variants={RISE}>
              <RecordMasthead
                icon={<CheckSquare className="size-6" />}
                iconTone={due.risk === 'overdue' ? T.danger : undefined}
                eyebrow={legalCase
                  ? `مهمة على القضية ${legalCase.case_number}`
                  : legalRequest
                    ? `مهمة على الطلب ${legalRequest.request_number}`
                    : 'مهمة داخلية'}
                title={task.title}
                meta={
                  <>
                    <span className="inline-flex items-center gap-1.5">
                      <UserIcon className="size-3.5 text-[#8a94a6]" />
                      {assignee?.name ?? '—'}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Plus className="size-3.5 text-[#8a94a6]" />
                      أنشأها {creator?.name ?? '—'}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <CalendarClock className="size-3.5 text-[#8a94a6]" />
                      {fmtDate(task.created_at)}
                    </span>
                  </>
                }
                markers={
                  <>
                    <Marker tone={status.tone}>{status.label}</Marker>
                    <Marker tone={priority.tone(task.priority)}>
                      أولوية {priority.label(task.priority)}
                    </Marker>
                    {due.text && <Marker tone={due.tone}>{due.text}</Marker>}
                  </>
                }
                actions={
                  <>
                    {/* One primary: whichever transition comes next for this
                        state. Starting outranks completing on a `new` task. */}
                    {canStart && (
                      <button type="button" onClick={handleStart} className={cn(BTN.gold, 'px-3.5 py-2 text-[13px]')}>
                        <Play className="size-4" />
                        بدء التنفيذ
                      </button>
                    )}
                    {canComplete && !closed && (
                      <button
                        type="button"
                        onClick={() => void handleComplete()}
                        className={cn(canStart ? BTN.ghost : BTN.gold, 'px-3.5 py-2 text-[13px]')}
                      >
                        <Check className="size-4" />
                        إنجاز المهمة
                      </button>
                    )}
                    {canUpdate && !closed && (
                      <Link href={`/tasks/${task.id}/edit`} className={cn(BTN.ghost, 'px-3.5 py-2 text-[13px]')}>
                        <Pencil className="size-4" />
                        تعديل
                      </Link>
                    )}
                    <ActionMenu actions={menu} label="إجراءات أخرى على المهمة" />
                  </>
                }
              >
                {/* Registry strip — the three facts staff check before acting */}
                <div className="text-[11px] font-bold tracking-[0.08em] text-[#5b6677]">بيانات المتابعة</div>
                <div className="mt-3 grid gap-x-8 gap-y-4 sm:grid-cols-3">
                  <div className="min-w-0">
                    <div className="mb-1 text-[11.5px] font-semibold text-[#5b6677]">تاريخ الاستحقاق</div>
                    <div dir="ltr" className={cn('text-right text-[15px] tabular-nums', DUE_TEXT_TONE[due.risk])}>
                      {fmtCalendar(task.due_date)}
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="mb-1 text-[11.5px] font-semibold text-[#5b6677]">التذكير</div>
                    <div className="text-[15px] font-semibold text-[#1c2434]">{reminderLabel(task.reminder_days)}</div>
                  </div>
                  <div className="min-w-0">
                    <div className="mb-1 text-[11.5px] font-semibold text-[#5b6677]">المرجع</div>
                    {legalCase || legalRequest ? (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {legalCase && (
                          <Link
                            href={`/cases/${legalCase.id}`}
                            dir="ltr"
                            className="inline-flex items-center rounded-md border border-[#e3e8f0] bg-[#fafbfd] px-1.5 py-0.5 font-mono text-[13px] font-semibold text-[#1e2f54] transition-colors hover:border-[#c9a227]/50 hover:bg-[#c9a227]/[0.08] hover:text-[#b8902a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9a227]/45"
                          >
                            {legalCase.case_number}
                          </Link>
                        )}
                        {legalRequest && (
                          <Link
                            href={`/advisory/requests/${legalRequest.id}`}
                            dir="ltr"
                            className="inline-flex items-center rounded-md border border-[#e3e8f0] bg-[#fafbfd] px-1.5 py-0.5 font-mono text-[13px] font-semibold text-[#1e2f54] transition-colors hover:border-[#c9a227]/50 hover:bg-[#c9a227]/[0.08] hover:text-[#b8902a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9a227]/45"
                          >
                            {legalRequest.request_number}
                          </Link>
                        )}
                      </div>
                    ) : (
                      <div className="text-[15px] italic text-[#a8b0be]">لا يوجد</div>
                    )}
                  </div>
                </div>
              </RecordMasthead>
            </motion.div>

            {/* ── Contextual banner — only when there is something to act on ─ */}
            {due.risk === 'overdue' && (
              <motion.div variants={RISE}>
                <InfoNote tone={T.danger} icon={<AlarmClock className="size-[18px]" />}>
                  {due.text} — تجاوزت المهمة موعد استحقاقها ({fmtCalendar(task.due_date)}) دون إنجاز.
                  {canComplete && ' أنجزها الآن أو عدّل موعد الاستحقاق.'}
                </InfoNote>
              </motion.div>
            )}
            {due.risk === 'today' && (
              <motion.div variants={RISE}>
                <InfoNote tone={T.gold} icon={<CalendarClock className="size-[18px]" />}>
                  تستحق هذه المهمة اليوم. لم يتبقَّ وقت إضافي قبل احتسابها متأخرة.
                </InfoNote>
              </motion.div>
            )}
            {closed && (
              <motion.div variants={RISE}>
                <InfoNote tone={T.success} icon={<CheckCircle2 className="size-[18px]" />}>
                  المهمة مكتملة — لا تظهر في قوائم المتابعة ولن يُرسل لها تذكير.
                </InfoNote>
              </motion.div>
            )}
            {legalCase && legalCase.status && !['active', 'new'].includes(legalCase.status) && !closed && (
              <motion.div variants={RISE}>
                <InfoNote tone={T.warning} icon={<Archive className="size-[18px]" />}>
                  القضية {legalCase.case_number} لم تعد مفتوحة، والمهمة ما زالت قائمة. راجع ما إذا كانت لا تزال مطلوبة.
                </InfoNote>
              </motion.div>
            )}

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">

              {/* Description leads — it is what the assignee actually reads */}
              <motion.div variants={RISE} className="lg:col-span-2">
                <div className={cn(CARD, 'overflow-hidden')}>
                  <CardHead icon={<ListChecks className="size-[18px]" />} title="تفاصيل المهمة" />
                  <div className="p-5">
                    {task.description ? (
                      <FieldCard icon={<ScrollText className="size-4" />} label="وصف المهمة" accent={T.neutral}>
                        {task.description}
                      </FieldCard>
                    ) : (
                      <div className="rounded-xl border border-dashed border-[#e3e8f0] bg-[#fafbfd] px-4 py-6 text-center">
                        <p className="text-[13.5px] text-[#8a94a6]">لم يُضَف وصف لهذه المهمة.</p>
                        {canUpdate && !closed && (
                          <Link
                            href={`/tasks/${task.id}/edit`}
                            className="mt-2 inline-flex items-center gap-1.5 rounded text-[13px] font-bold text-[#b8902a] underline-offset-4 transition-colors hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9a227]/40"
                          >
                            <Pencil className="size-3.5" />
                            إضافة وصف
                          </Link>
                        )}
                      </div>
                    )}

                    <hr className="my-5 border-0 border-t border-[#e3e8f0]" />

                    <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-x-6 gap-y-5">
                      <KV label="مسؤول التنفيذ">
                        <span className="inline-flex items-center gap-1.5">
                          <UserIcon className="size-3.5 text-[#8a94a6]" />
                          {assignee?.name ?? '—'}
                        </span>
                      </KV>
                      <KV label="أنشئ بواسطة">
                        <span className="inline-flex items-center gap-1.5">
                          <UserIcon className="size-3.5 text-[#8a94a6]" />
                          {creator?.name ?? '—'}
                        </span>
                      </KV>
                      <KV label="تاريخ الإنشاء">
                        <span dir="ltr" className="block text-right tabular-nums">{fmtDateTime(task.created_at)}</span>
                      </KV>
                    </div>
                  </div>
                </div>
              </motion.div>

              {/* Margin — reminder state and the parent case */}
              <div className="space-y-5 lg:col-span-1">

                <motion.div variants={FADE} className={cn(CARD, 'overflow-hidden')}>
                  <SectionLabel>التذكير</SectionLabel>
                  <div className="flex items-start gap-3 px-5 pb-5 pt-1">
                    <span className={cn(
                      'grid size-10 shrink-0 place-items-center rounded-xl',
                      closed ? 'bg-[#eef1f6] text-[#8a94a6]'
                        : task.reminder_sent_at ? T.success
                        : T.info,
                    )}>
                      {task.reminder_sent_at ? <BellRing className="size-5" /> : <Bell className="size-5" />}
                    </span>
                    <div className="min-w-0">
                      <div className="text-[14px] font-bold text-[#1c2434]">
                        {closed ? 'لا تذكير — المهمة مكتملة'
                          : task.reminder_sent_at ? 'أُرسل التذكير'
                          : `${reminderLabel(task.reminder_days)} من الاستحقاق`}
                      </div>
                      <div className="mt-0.5 text-[12px] leading-relaxed text-[#5b6677]">
                        {closed
                          ? 'أُوقف التذكير عند إنجاز المهمة.'
                          : task.reminder_sent_at
                            ? <>أُرسل إلى {assignee?.name ?? 'مسؤول التنفيذ'} في <span dir="ltr" className="tabular-nums">{fmtDateTime(task.reminder_sent_at)}</span>.</>
                            : <>سيصل إلى {assignee?.name ?? 'مسؤول التنفيذ'} يوم <span dir="ltr" className="font-semibold tabular-nums">{fmtCalendar(reminderDate)}</span>.</>}
                      </div>
                    </div>
                  </div>
                </motion.div>

                <motion.div variants={FADE} className={cn(legalCase || legalRequest ? CARD : CARD_QUIET, 'overflow-hidden')}>
                  <SectionLabel>المرجع المرتبط</SectionLabel>
                  {legalCase && (
                    <ReferenceLink
                      href={`/cases/${legalCase.id}`}
                      icon={<Scale className="size-5" />}
                      number={legalCase.case_number}
                      subject={legalCase.subject}
                    />
                  )}
                  {legalRequest && (
                    <ReferenceLink
                      href={`/advisory/requests/${legalRequest.id}`}
                      icon={<Briefcase className="size-5" />}
                      number={legalRequest.request_number}
                      subject={legalRequest.subject}
                    />
                  )}
                  {!legalCase && !legalRequest && (
                    <div className="px-5 pb-5 pt-1">
                      <p className="text-[13px] leading-relaxed text-[#5b6677]">
                        هذه مهمة إدارية غير مرتبطة بقضية ولا بطلب قانوني.
                        {canUpdate && !closed && ' يمكنك ربطها من صفحة التعديل.'}
                      </p>
                    </div>
                  )}
                </motion.div>
              </div>
            </div>
          </motion.div>
        </PageShell>
      </PageWrapper>

      {confirmDialog}
    </AppLayout>
  )
}

/** A linked reference (case or advisory request) in the record's margin. */
function ReferenceLink({ href, icon, number, subject }: {
  href: string
  icon: React.ReactNode
  number: string
  subject: string
}) {
  return (
    <Link
      href={href}
      className="group flex items-start gap-3 px-5 pb-5 pt-1 transition-colors hover:bg-[#f9fbfd] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#c9a227]/45"
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#16233f]/[0.05] text-[#27406f] transition-colors group-hover:bg-[#c9a227]/15 group-hover:text-[#b8902a]">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span dir="ltr" className="block text-right font-mono text-[13px] font-bold text-[#1e2f54]">
          {number}
        </span>
        <span className="mt-0.5 block truncate text-[13px] text-[#5b6677] transition-colors group-hover:text-[#b8902a]">
          {subject}
        </span>
      </span>
      <ArrowLeft className="mt-2.5 size-4 shrink-0 text-[#c2c9d6] transition-colors group-hover:text-[#b8902a]" />
    </Link>
  )
}
