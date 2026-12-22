import { Head, Link, router } from '@inertiajs/react'
import { motion } from 'framer-motion'
import {
  CalendarClock, ArrowRight, Pencil, Check, Ban, Building2, FileCheck,
  AlarmClock, RefreshCw, StickyNote, History, Stamp, BellRing, UserCog,
  CheckCircle2, XCircle, ArrowLeft, CalendarDays,
} from 'lucide-react'
import AppLayout from '@/Layouts/AppLayout'
import { PageWrapper } from '@/Components/shared/PageWrapper'
import { Breadcrumb } from '@/Components/shared/Breadcrumb'
import {
  PageShell, RecordMasthead, Marker, CARD, CARD_QUIET, BTN, T, STACK, RISE,
  KV, SectionLabel, FieldCard, InfoNote, Empty, fmtDateTime,
} from '@/Components/shared/DetailKit'
import { ActionMenu, type MenuAction } from '@/Components/ui/ActionMenu'
import { useConfirm } from '@/Components/ui/ConfirmDialog'
import { useLookup } from '@/lib/lookups'
import {
  obligationStatus, obligationDueRisk, recurrenceLabel, isObligationLive, clientLabel,
  contractStage,
} from '@/lib/advisory'
import { fmtCalendar, daysUntil } from '@/lib/dates'
import { reportError } from '@/lib/reportError'
import { cn } from '@/lib/utils'
import type { Obligation, ObligationAbilities } from '@/types/models'
import type { PageProps } from '@/types/inertia'

interface ActivityRow {
  id:          string
  description: string
  causer_name: string
  created_at:  string
}

interface Props extends PageProps {
  obligation: Obligation
  activities: ActivityRow[]
  can:        ObligationAbilities
}

/**
 * One standing deadline, in full (D-13).
 *
 * The list remains the working screen — it is sorted by date, filtered by
 * bucket, and carries the two verbs on every row. This page exists for what a
 * row cannot hold: the notes, the reminder window, how far the recurrence runs,
 * the contract the deadline hangs off, and who changed what.
 *
 * ⭐ Recurrence is explained on the page rather than merely labelled, because
 * closing a repeating obligation writes a row into next year — measured from the
 * CURRENT due date, never from the closing date. That is the one surprising
 * consequence of the primary button, so the button says it before it is pressed
 * and the panel says it while there is still time to read.
 */
export default function ObligationShow({ obligation, activities, can }: Props) {
  const type = useLookup('obligation_type')
  const { confirm, confirmDialog } = useConfirm()

  const status   = obligationStatus(obligation.status)
  const due      = obligationDueRisk(obligation.due_date, obligation.status)
  const live     = isObligationLive(obligation.status)
  const repeats  = obligation.recurrence !== 'none'
  const dueIn    = daysUntil(obligation.due_date)
  const contract = obligation.contract

  async function complete() {
    const ok = await confirm({
      title: `إغلاق الالتزام «${obligation.title}»؟`,
      message: repeats
        ? `سيُسجَّل منجزاً، وسيفتح النظام دورته التالية تلقائياً محسوبة من تاريخ استحقاقه الحالي (${fmtCalendar(obligation.due_date)}).`
        : 'سيُسجَّل منجزاً ويخرج من قوائم المتابعة.',
      confirmLabel: 'إغلاق الالتزام',
      tone: 'primary',
    })
    if (!ok) return

    router.post(`/advisory/obligations/${obligation.id}/complete`, {}, { onError: reportError })
  }

  async function cancel() {
    const ok = await confirm({
      title: `إلغاء الالتزام «${obligation.title}»؟`,
      message: 'الإلغاء يعني أن هذا الموعد لم يعد ينطبق. يبقى في السجل ولا يولّد دورة تالية.',
      confirmLabel: 'إلغاء الالتزام',
      tone: 'danger',
    })
    if (!ok) return

    router.post(`/advisory/obligations/${obligation.id}/cancel`, {}, { onError: reportError })
  }

  const menu: MenuAction[] = [
    ...(can.viewCompany && obligation.client
      ? [{
          key: 'company',
          label: 'الملف القانوني للشركة',
          icon: <Building2 className="size-4" />,
          onSelect: () => router.visit(`/advisory/companies/${obligation.client!.id}`),
        }]
      : []),
    ...(can.cancel
      ? [{
          key: 'cancel',
          label: 'إلغاء الالتزام',
          icon: <Ban className="size-4" />,
          danger: true,
          onSelect: () => void cancel(),
        }]
      : []),
  ]

  return (
    <AppLayout>
      <Head title={`التزام — ${obligation.title}`} />
      <PageWrapper>
        <PageShell>
          <Breadcrumb
            items={[
              { label: 'الرئيسية', href: '/dashboard' },
              { label: 'الالتزامات', href: '/advisory/obligations' },
              { label: obligation.title },
            ]}
          />

          <motion.div variants={STACK} initial="initial" animate="animate" className="space-y-5">
            <motion.div variants={RISE}>
              <RecordMasthead
                icon={<CalendarClock className="size-6" />}
                iconTone={due.risk === 'overdue' ? T.danger : undefined}
                eyebrow={`التزام — ${type.label(obligation.type)}`}
                title={obligation.title}
                meta={
                  <>
                    <span className="inline-flex items-center gap-1.5">
                      <Building2 className="size-3.5 text-[#8a94a6]" />
                      {clientLabel(obligation.client)}
                    </span>
                    {contract && (
                      <span className="inline-flex items-center gap-1.5">
                        <FileCheck className="size-3.5 text-[#8a94a6]" />
                        <span dir="ltr" className="font-mono">{contract.contract_number}</span>
                      </span>
                    )}
                    {repeats && (
                      <span className="inline-flex items-center gap-1.5">
                        <RefreshCw className="size-3.5 text-[#8a94a6]" />
                        {recurrenceLabel(obligation.recurrence)}
                      </span>
                    )}
                  </>
                }
                markers={
                  <>
                    <Marker tone={status.tone}>{status.label}</Marker>
                    {due.text && <Marker tone={due.tone}>{due.text}</Marker>}
                    {!obligation.responsible && live && <Marker tone={T.warning}>بلا مسؤول</Marker>}
                  </>
                }
                actions={
                  <>
                    <Link href="/advisory/obligations" className={cn(BTN.ghost, 'px-3.5 py-2 text-[13px]')}>
                      <ArrowRight className="size-4" />
                      عودة
                    </Link>
                    {can.complete && (
                      <button type="button" onClick={() => void complete()} className={cn(BTN.gold, 'px-3.5 py-2 text-[13px]')}>
                        <Check className="size-4" />
                        إغلاق الالتزام
                      </button>
                    )}
                    {can.update && (
                      <Link
                        href={`/advisory/obligations/${obligation.id}/edit`}
                        className={cn(BTN.ghost, 'px-3.5 py-2 text-[13px]')}
                      >
                        <Pencil className="size-4" />
                        تعديل
                      </Link>
                    )}
                    <ActionMenu actions={menu} label="إجراءات أخرى على الالتزام" />
                  </>
                }
              >
                <div className="text-[11px] font-bold tracking-[0.08em] text-[#5b6677]">بيانات المتابعة</div>
                <div className="mt-3 grid gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="min-w-0">
                    <div className="mb-1 text-[11.5px] font-semibold text-[#5b6677]">تاريخ الاستحقاق</div>
                    <div dir="ltr" className="text-right text-[15px] font-semibold tabular-nums text-[#1c2434]">
                      {fmtCalendar(obligation.due_date)}
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="mb-1 text-[11.5px] font-semibold text-[#5b6677]">المسؤول</div>
                    {obligation.responsible ? (
                      <div className="text-[15px] font-semibold text-[#1c2434]">{obligation.responsible.name}</div>
                    ) : (
                      <div className="text-[15px] font-semibold text-[#b8902a]">لم يُحدَّد بعد</div>
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="mb-1 text-[11.5px] font-semibold text-[#5b6677]">مهلة التنبيه</div>
                    <div className="text-[15px] font-semibold text-[#1c2434]">
                      {obligation.reminder_days === 0
                        ? 'يوم الاستحقاق'
                        : `${obligation.reminder_days} يوماً قبل الموعد`}
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="mb-1 text-[11.5px] font-semibold text-[#5b6677]">التكرار</div>
                    <div className="text-[15px] font-semibold text-[#1c2434]">
                      {recurrenceLabel(obligation.recurrence)}
                    </div>
                  </div>
                </div>
              </RecordMasthead>
            </motion.div>

            {/* ── Context banners — only where there is something to act on ── */}
            {due.risk === 'overdue' && (
              <motion.div variants={RISE}>
                <InfoNote tone={T.danger} icon={<AlarmClock className="size-[18px]" />}>
                  {due.text} — مرّ موعد الاستحقاق ({fmtCalendar(obligation.due_date)}) ولم يُغلَق الالتزام بعد.
                </InfoNote>
              </motion.div>
            )}

            {live && due.risk !== 'overdue' && dueIn !== null && dueIn <= obligation.reminder_days && (
              <motion.div variants={RISE}>
                <InfoNote tone={T.gold} icon={<BellRing className="size-[18px]" />}>
                  دخل الالتزام نطاق التنبيه — يستحق
                  {dueIn === 0 ? ' اليوم' : ` بعد ${dueIn} يوماً`} ({fmtCalendar(obligation.due_date)}).
                </InfoNote>
              </motion.div>
            )}

            {live && !obligation.responsible && (
              <motion.div variants={RISE}>
                {/* The same silent gap D-04 solved for unassigned requests: a
                    row nobody owns is invisible to every scope-'own' user. */}
                <InfoNote tone={T.warning} icon={<UserCog className="size-[18px]" />}>
                  لا مسؤول على هذا الالتزام — لا يظهر في قائمة أي موظف صلاحيته محصورة بسجلاته، ولن يصله تنبيه.
                </InfoNote>
              </motion.div>
            )}

            {obligation.status === 'completed' && (
              <motion.div variants={RISE}>
                <InfoNote tone={T.success} icon={<CheckCircle2 className="size-[18px]" />}>
                  أُغلق هذا الالتزام
                  {obligation.completed_at ? ` في ${fmtDateTime(obligation.completed_at)}` : ''}
                  {repeats ? ' — وفُتحت دورته التالية تلقائياً كسجل مستقل.' : '.'}
                </InfoNote>
              </motion.div>
            )}

            {obligation.status === 'cancelled' && (
              <motion.div variants={RISE}>
                <InfoNote tone={T.neutral} icon={<XCircle className="size-[18px]" />}>
                  أُلغي هذا الالتزام — لم يعد الموعد منطبقاً. يبقى في السجل ولا يولّد دورة تالية.
                </InfoNote>
              </motion.div>
            )}

            {/* ── The page proper ── */}
            <motion.div variants={RISE} className="grid grid-cols-1 gap-5 lg:grid-cols-3">
              <div className="space-y-5 lg:col-span-2">
                {obligation.notes ? (
                  /* 🔴 Office-internal. `PortalObligationController` never
                     selects this column, so it cannot reach a company. */
                  <FieldCard icon={<StickyNote className="size-4" />} label="ملاحظات المكتب" accent={T.neutral}>
                    {obligation.notes}
                  </FieldCard>
                ) : (
                  <div className={cn(CARD, 'p-5')}>
                    <SectionLabel>ملاحظات المكتب</SectionLabel>
                    <div className="rounded-xl border border-dashed border-[#e3e8f0] bg-[#fafbfd] px-4 py-6 text-center">
                      <p className="text-[13.5px] text-[#8a94a6]">لا ملاحظات على هذا الالتزام.</p>
                      {can.update && (
                        <Link
                          href={`/advisory/obligations/${obligation.id}/edit`}
                          className="mt-2 inline-flex items-center gap-1.5 rounded text-[13px] font-bold text-[#b8902a] underline-offset-4 transition-colors hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9a227]/40"
                        >
                          <Pencil className="size-3.5" />
                          إضافة ملاحظة
                        </Link>
                      )}
                    </div>
                  </div>
                )}

                <div className={cn(CARD, 'p-5')}>
                  <SectionLabel>
                    <span className="inline-flex items-center gap-2">
                      <RefreshCw className="size-4 text-[#8a94a6]" />
                      دورة التكرار
                    </span>
                  </SectionLabel>

                  {repeats ? (
                    <div className="mt-3 space-y-3">
                      <p className="text-[13px] leading-relaxed text-[#5b6677]">
                        عند إغلاق هذا الالتزام يفتح النظام دورته التالية تلقائياً، محسوبةً من{' '}
                        <strong className="font-bold text-[#1c2434]">تاريخ الاستحقاق الحالي</strong>{' '}
                        لا من تاريخ الإغلاق — فلا ينزلق الموعد سنةً بعد أخرى حين يتأخّر الإغلاق.
                      </p>
                      <div className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
                        <KV label="الوتيرة">{recurrenceLabel(obligation.recurrence)}</KV>
                        <KV label="يتكرر حتى">
                          {obligation.recurrence_until
                            ? <span dir="ltr" className="tabular-nums">{fmtCalendar(obligation.recurrence_until)}</span>
                            : 'بلا نهاية محدّدة'}
                        </KV>
                      </div>
                    </div>
                  ) : (
                    <p className="mt-3 text-[13px] leading-relaxed text-[#5b6677]">
                      موعد لمرة واحدة — إغلاقه يُخرجه من قوائم المتابعة ولا يولّد دورة تالية.
                    </p>
                  )}
                </div>

                <div className={cn(CARD, 'p-5')}>
                  <SectionLabel>
                    <span className="inline-flex items-center gap-2">
                      <CalendarDays className="size-4 text-[#8a94a6]" />
                      تفاصيل السجل
                    </span>
                  </SectionLabel>
                  <div className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(190px,1fr))] gap-x-6 gap-y-5">
                    <KV label="نوع الالتزام">{type.label(obligation.type)}</KV>
                    <KV label="الحالة">{status.label}</KV>
                    <KV label="تاريخ التسجيل">
                      <span dir="ltr" className="tabular-nums">{fmtCalendar(obligation.created_at)}</span>
                    </KV>
                    <KV label="تاريخ الإغلاق">
                      {obligation.completed_at
                        ? <span dir="ltr" className="tabular-nums">{fmtDateTime(obligation.completed_at)}</span>
                        : <span className="text-[#c2c9d6]">—</span>}
                    </KV>
                    <KV label="التنبيه">
                      {obligation.reminder_sent_at
                        ? <span dir="ltr" className="tabular-nums">{fmtDateTime(obligation.reminder_sent_at)}</span>
                        : <span className="text-[#c2c9d6]">لم يُرسل بعد</span>}
                    </KV>
                  </div>
                </div>
              </div>

              {/* ── Right rail ── */}
              <div className="space-y-5">
                <div className={cn(CARD, 'p-5')}>
                  <SectionLabel>الشركة</SectionLabel>
                  <div className="mt-3 space-y-3">
                    <KV label="الاسم">{clientLabel(obligation.client)}</KV>
                    {can.viewCompany && obligation.client && (
                      <Link
                        href={`/advisory/companies/${obligation.client.id}`}
                        className={cn(BTN.ghost, 'w-full justify-center px-3 py-2 text-[12.5px]')}
                      >
                        <Building2 className="size-3.5" />
                        الملف القانوني للشركة
                      </Link>
                    )}
                  </div>
                </div>

                <div className={cn(CARD, 'p-5')}>
                  <SectionLabel>العقد المرتبط</SectionLabel>

                  {contract ? (
                    /* Not every legal-team member may open the contract: the
                       obligation and the contract carry different definitions of
                       «own» (D-08). Show the reference either way, link only
                       where the server said yes. */
                    can.viewContract ? (
                      <Link
                        href={`/advisory/contracts/${contract.id}`}
                        className={cn(CARD_QUIET, 'group mt-3 flex items-start gap-3 p-3 transition-colors hover:border-[#cfd6e2]')}
                      >
                        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#16233f]/[0.05] text-[#27406f] transition-colors group-hover:bg-[#c9a227]/15 group-hover:text-[#b8902a]">
                          <FileCheck className="size-4" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span dir="ltr" className="block text-right font-mono text-[12px] font-bold text-[#27406f]">
                            {contract.contract_number}
                          </span>
                          <span className="mt-0.5 block truncate text-[13px] font-semibold text-[#16233f]">
                            {contract.title}
                          </span>
                          {contract.stage && (
                            <span className={cn('mt-1.5 inline-flex rounded-full px-2 py-0.5 text-[11px] font-bold', contractStage(contract.stage).tone)}>
                              {contractStage(contract.stage).label}
                            </span>
                          )}
                        </span>
                        <ArrowLeft className="mt-2 size-4 shrink-0 text-[#c2c9d6] transition-colors group-hover:text-[#b8902a]" />
                      </Link>
                    ) : (
                      <div className={cn(CARD_QUIET, 'mt-3 p-3')}>
                        <span dir="ltr" className="block text-right font-mono text-[12px] font-bold text-[#5b6677]">
                          {contract.contract_number}
                        </span>
                        <span className="mt-0.5 block truncate text-[13px] font-semibold text-[#16233f]">
                          {contract.title}
                        </span>
                        <p className="mt-1.5 text-[11.5px] text-[#8a94a6]">لا تملك صلاحية فتح هذا العقد.</p>
                      </div>
                    )
                  ) : (
                    <p className="mt-3 text-[12.5px] text-[#8a94a6]">
                      التزام قائم بذاته — غير مرتبط بعقد.
                    </p>
                  )}
                </div>

                <div className={cn(CARD, 'p-5')}>
                  <SectionLabel>
                    <span className="inline-flex items-center gap-2">
                      <History className="size-4 text-[#8a94a6]" />
                      سجل النشاط
                    </span>
                  </SectionLabel>

                  {activities.length === 0 ? (
                    <Empty
                      icon={<History className="size-7" />}
                      title="لا سجل نشاط بعد"
                      description="يُسجَّل هنا كل تعديل على الالتزام مع اسم من قام به ووقته."
                    />
                  ) : (
                    <ol className="mt-3 space-y-2.5">
                      {activities.map((a) => (
                        <li key={a.id} className={cn(CARD_QUIET, 'flex items-start gap-2.5 p-3')}>
                          <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-[#16233f]/[0.06] text-[#27406f]">
                            <Stamp className="size-3.5" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="text-[13px] font-semibold text-[#1c2434]">{a.description}</div>
                            <div className="mt-0.5 text-[11.5px] text-[#8a94a6]">
                              {a.causer_name} — <span dir="ltr">{fmtDateTime(a.created_at)}</span>
                            </div>
                          </div>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              </div>
            </motion.div>
          </motion.div>
        </PageShell>
      </PageWrapper>

      {confirmDialog}
    </AppLayout>
  )
}
