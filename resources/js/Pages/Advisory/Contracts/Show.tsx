import { Deferred, Head, Link, router, useForm } from '@inertiajs/react'
import { motion } from 'framer-motion'
import {
  FileCheck, ArrowRight, Pencil, Archive, Download, Upload, Trash2, Building2,
  AlarmClock, RefreshCw, ScrollText, Briefcase, CalendarClock, Plus, Info,
} from 'lucide-react'
import { useRef } from 'react'
import AppLayout from '@/Layouts/AppLayout'
import { PageWrapper } from '@/Components/shared/PageWrapper'
import { Breadcrumb } from '@/Components/shared/Breadcrumb'
import {
  PageShell, RecordMasthead, Marker, Badge, CARD, CARD_QUIET, BTN, T, STACK, RISE,
  KV, SectionLabel, InfoNote, CopyValue, Empty, fmtDate,
} from '@/Components/shared/DetailKit'
import { TabSkeleton } from '@/Components/advisory/TabStrip'
import { ActionMenu, type MenuAction } from '@/Components/ui/ActionMenu'
import { useConfirm } from '@/Components/ui/ConfirmDialog'
import { useLookup } from '@/lib/lookups'
import {
  contractStage, contractExpiryRisk, isDerivedStage, clientLabel, CONTRACT_REVIEW_TYPE,
  requestStatus, obligationDueRisk, obligationStatus, recurrenceLabel, fileSize,
} from '@/lib/advisory'
import { fmtCalendar, daysUntil } from '@/lib/dates'
import { reportError } from '@/lib/reportError'
import { cn } from '@/lib/utils'
import type {
  AdvisoryContract, AdvisoryContractAbilities, AdvisoryContractFile,
  ContractReview, Obligation,
} from '@/types/models'
import type { PageProps } from '@/types/inertia'

interface Props extends PageProps {
  contract: AdvisoryContract
  file:     AdvisoryContractFile | null
  /** IMMEDIATE — the review history is why this page exists (D-08). */
  reviews:  ContractReview[]
  can:      AdvisoryContractAbilities
  /** Deferred — `undefined` until the follow-up request lands. */
  obligations?: Obligation[]
}

const ACCEPT = '.pdf,.docx,.xlsx,.jpg,.jpeg,.png'

/**
 * One contract, and everything the office has ever done to it.
 *
 * ⭐ Deliberately NOT tabbed, unlike every other record page in the module. D-08
 * makes the review timeline the hero of this screen — a contract collects an
 * initial review, an addendum and a renewal across its life, and that history is
 * the answer to the question that brings anyone here. Putting it behind a tab
 * would hide the point of the page one click deep to satisfy a blueprint.
 */
export default function AdvisoryContractShow({ contract, file, reviews, can, obligations }: Props) {
  const type = useLookup('advisory_contract_type')
  const { confirm, confirmDialog } = useConfirm()
  const fileInput = useRef<HTMLInputElement>(null)

  const stage  = contractStage(contract.stage)
  const expiry = contractExpiryRisk(contract.end_date, contract.stage)
  const renewalIn = daysUntil(contract.renewal_date)

  const upload = useForm<{ file: File | null }>({ file: null })

  function pickFile(selected: File | null) {
    if (!selected) return
    upload.setData('file', selected)
    upload.post(`/advisory/contracts/${contract.id}/file`, {
      forceFormData: true,
      preserveScroll: true,
      onError: reportError,
      onSuccess: () => upload.reset(),
    })
  }

  async function removeFile() {
    const ok = await confirm({
      title: 'حذف نسخة العقد؟',
      message: `«${file?.name}» — سيُحذف الملف نهائياً من التخزين، ولن تعود الشركة تراه في بوابتها.`,
      confirmLabel: 'حذف النسخة',
      tone: 'danger',
    })
    if (!ok) return

    router.delete(`/advisory/contracts/${contract.id}/file`, {
      preserveScroll: true,
      onError: reportError,
    })
  }

  async function archive() {
    const ok = await confirm({
      title: `أرشفة العقد ${contract.contract_number}؟`,
      message: `«${contract.title}» — الأرشفة تُخرج العقد من الخدمة: يختفي من قوائم المتابعة ومن بوابة الشركة، وتتوقف تنبيهاته. يبقى في السجل بكل مراجعاته.`,
      confirmLabel: 'أرشفة العقد',
      tone: 'danger',
    })
    if (!ok) return

    router.post(`/advisory/contracts/${contract.id}/archive`, {}, { onError: reportError })
  }

  const menu: MenuAction[] = [
    ...(can.manageFile && file
      ? [{ key: 'delete-file', label: 'حذف نسخة العقد', icon: <Trash2 className="size-4" />, onSelect: () => void removeFile() }]
      : []),
    ...(can.archive
      ? [{ key: 'archive', label: 'أرشفة العقد', icon: <Archive className="size-4" />, danger: true, onSelect: () => void archive() }]
      : []),
  ]

  return (
    <AppLayout>
      <Head title={`${contract.contract_number} — ${contract.title}`} />
      <PageWrapper>
        <PageShell>
          <Breadcrumb
            items={[
              { label: 'الرئيسية', href: '/dashboard' },
              { label: 'عقود الشركات', href: '/advisory/contracts' },
              { label: contract.contract_number },
            ]}
          />

          <motion.div variants={STACK} initial="initial" animate="animate" className="space-y-5">
            <motion.div variants={RISE}>
              <RecordMasthead
                icon={<FileCheck className="size-6" />}
                iconTone={expiry.risk === 'overdue' ? T.danger : undefined}
                eyebrow={`عقد شركة — ${contract.type ? type.label(contract.type) : 'غير مصنّف'}`}
                title={contract.title}
                meta={
                  <>
                    <span className="inline-flex items-center gap-1.5">
                      <Building2 className="size-3.5 text-[#8a94a6]" />
                      {clientLabel(contract.client)}
                    </span>
                    {contract.counterparty && <span>الطرف الآخر: {contract.counterparty}</span>}
                  </>
                }
                markers={
                  <>
                    <Marker tone={stage.tone}>{stage.label}</Marker>
                    {expiry.text && <Marker tone={expiry.tone}>{expiry.text}</Marker>}
                  </>
                }
                actions={
                  <>
                    <Link
                      href="/advisory/contracts"
                      className={cn(BTN.ghost, 'px-3.5 py-2 text-[13px]')}
                    >
                      <ArrowRight className="size-4" />
                      عودة
                    </Link>
                    {can.update && (
                      <Link
                        href={`/advisory/contracts/${contract.id}/edit`}
                        className={cn(BTN.primary, 'px-3.5 py-2 text-[13px]')}
                      >
                        <Pencil className="size-4" />
                        تعديل
                      </Link>
                    )}
                    <ActionMenu actions={menu} label="إجراءات أخرى على العقد" />
                  </>
                }
              >
                <div className="text-[11px] font-bold tracking-[0.08em] text-[#5b6677]">بيانات العقد</div>
                <div className="mt-3 grid gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="min-w-0">
                    <div className="mb-1 text-[11.5px] font-semibold text-[#5b6677]">رقم العقد</div>
                    <CopyValue value={contract.contract_number} ariaLabel="رقم العقد" />
                  </div>
                  <div className="min-w-0">
                    <div className="mb-1 text-[11.5px] font-semibold text-[#5b6677]">تاريخ البدء</div>
                    <div dir="ltr" className="text-right text-[13.5px] tabular-nums text-[#1c2434]">
                      {contract.start_date ? fmtCalendar(contract.start_date) : '—'}
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="mb-1 text-[11.5px] font-semibold text-[#5b6677]">تاريخ الانتهاء</div>
                    <div dir="ltr" className="text-right text-[13.5px] tabular-nums text-[#1c2434]">
                      {contract.end_date ? fmtCalendar(contract.end_date) : '—'}
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="mb-1 text-[11.5px] font-semibold text-[#5b6677]">موعد التجديد</div>
                    <div dir="ltr" className="text-right text-[13.5px] tabular-nums text-[#1c2434]">
                      {contract.renewal_date ? fmtCalendar(contract.renewal_date) : '—'}
                    </div>
                  </div>
                </div>
              </RecordMasthead>
            </motion.div>

            {/* ── Context banners ── */}
            {expiry.risk === 'overdue' && (
              <motion.div variants={RISE}>
                <InfoNote tone={T.danger} icon={<AlarmClock className="size-[18px]" />}>
                  انقضى هذا العقد في {fmtCalendar(contract.end_date)} ولم يُؤرشف بعد — راجع وضعه مع الشركة أو أرشفه.
                </InfoNote>
              </motion.div>
            )}

            {expiry.risk !== 'overdue' && expiry.text && (
              <motion.div variants={RISE}>
                <InfoNote tone={expiry.tone} icon={<AlarmClock className="size-[18px]" />}>
                  {expiry.text} ({fmtCalendar(contract.end_date)}) — يصل التنبيه قبل {contract.reminder_days} يوماً من الموعد.
                </InfoNote>
              </motion.div>
            )}

            {renewalIn !== null && renewalIn >= 0 && renewalIn <= contract.reminder_days && (
              <motion.div variants={RISE}>
                <InfoNote tone={T.gold} icon={<RefreshCw className="size-[18px]" />}>
                  موعد التجديد بعد {renewalIn} يوماً ({fmtCalendar(contract.renewal_date)}) — وهو تنبيه مستقل عن تنبيه الانتهاء.
                </InfoNote>
              </motion.div>
            )}

            {isDerivedStage(contract.stage) && (
              <motion.div variants={RISE}>
                <InfoNote tone={T.info} icon={<Info className="size-[18px]" />}>
                  مرحلة «{stage.label}» يحسبها النظام — من طلبات المراجعة المرتبطة، أو من تاريخ الانتهاء — فلا تُختار يدوياً من النموذج.
                </InfoNote>
              </motion.div>
            )}

            {/* ── The page proper ── */}
            <motion.div variants={RISE} className="grid grid-cols-1 gap-5 lg:grid-cols-3">
              {/* ⭐ The hero: every review this contract has been through. */}
              <div className={cn(CARD, 'p-5 lg:col-span-2')}>
                <SectionLabel
                  action={
                    can.createRequest && (
                      /* The form opens already knowing what was clicked: this
                         company, «مراجعة عقد», and THIS contract as the document
                         under review. All three are re-derived server-side —
                         the contract is dropped unless it belongs to the same
                         company — so the link is a convenience, never a trust
                         boundary. */
                      <Link
                        href={`/advisory/requests/create?client_id=${contract.client_id}&type=${CONTRACT_REVIEW_TYPE}&advisory_contract_id=${contract.id}`}
                        className={cn(BTN.ghost, 'px-3 py-1.5 text-[12.5px]')}
                      >
                        <Plus className="size-3.5" />
                        طلب مراجعة
                      </Link>
                    )
                  }
                >
                  <span className="inline-flex items-center gap-2">
                    <ScrollText className="size-4 text-[#8a94a6]" />
                    مراجعات هذا العقد
                  </span>
                </SectionLabel>

                {reviews.length === 0 ? (
                  <Empty
                    icon={<ScrollText className="size-7" />}
                    title="لم يُراجَع هذا العقد بعد"
                    description="سجّل طلب «مراجعة عقد» مرتبطاً به، وستظهر كل مراجعاته هنا بترتيبها الزمني."
                  />
                ) : (
                  <ol className="mt-4 space-y-3">
                    {reviews.map((review) => {
                      const status = requestStatus(review.status)
                      return (
                        <li key={review.id}>
                          <Link
                            href={`/advisory/requests/${review.id}`}
                            className={cn(CARD_QUIET, 'flex flex-wrap items-center gap-3 p-3.5 transition-colors hover:border-[#cfd6e2]')}
                          >
                            <Briefcase className="size-4 shrink-0 text-[#8a94a6]" />
                            <span dir="ltr" className="font-mono text-[12.5px] font-bold text-[#27406f]">
                              {review.request_number}
                            </span>
                            <span className="min-w-0 flex-1 truncate text-[13.5px] font-semibold text-[#16233f]">
                              {review.subject}
                            </span>
                            <Badge tone={status.tone}>{status.label}</Badge>
                            <span dir="ltr" className="text-[12px] tabular-nums text-[#8a94a6]">
                              {fmtDate(review.created_at)}
                            </span>
                          </Link>
                        </li>
                      )
                    })}
                  </ol>
                )}
              </div>

              {/* ── Right rail ── */}
              <div className="space-y-5">
                <div className={cn(CARD, 'p-5')}>
                  <SectionLabel>نسخة العقد</SectionLabel>

                  {/* The label states who sees it, so the office's marked-up
                      draft never lands in the wrong slot — that belongs on the
                      review request, where `is_internal` governs it (S5). */}
                  <p className="mt-2 text-[12.5px] leading-relaxed text-[#8a94a6]">
                    النسخة المحفوظة هنا <strong className="font-bold text-[#5b6677]">تراها الشركة في بوابتها</strong>. مسوّدات المكتب تبقى مرفقات على طلب المراجعة.
                  </p>

                  {file ? (
                    <div className="mt-3 space-y-2">
                      <a
                        href={file.download_url}
                        className={cn(CARD_QUIET, 'flex items-center gap-2.5 p-3 text-[13px] font-semibold text-[#1e2f54] transition-colors hover:border-[#cfd6e2]')}
                      >
                        <Download className="size-4 shrink-0 text-[#8a94a6]" />
                        <span className="min-w-0 flex-1 truncate">{file.name}</span>
                        <span dir="ltr" className="text-[11.5px] font-normal text-[#8a94a6]">{fileSize(file.size)}</span>
                      </a>
                      {can.manageFile && (
                        <button type="button" onClick={() => fileInput.current?.click()} className={cn(BTN.ghost, 'w-full justify-center px-3 py-2 text-[12.5px]')}>
                          <Upload className="size-3.5" />
                          استبدال النسخة
                        </button>
                      )}
                    </div>
                  ) : can.manageFile ? (
                    <button type="button" onClick={() => fileInput.current?.click()} className={cn(BTN.gold, 'mt-3 w-full justify-center px-3 py-2 text-[12.5px]')}>
                      <Upload className="size-3.5" />
                      رفع نسخة العقد
                    </button>
                  ) : (
                    <p className="mt-3 text-[12.5px] text-[#8a94a6]">لم تُرفع نسخة بعد.</p>
                  )}

                  <input
                    ref={fileInput}
                    type="file"
                    accept={ACCEPT}
                    aria-label="نسخة العقد"
                    onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
                    className="hidden"
                  />

                  {upload.progress && (
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#eef1f6]">
                      <div className="h-full bg-[#c9a227] transition-all" style={{ width: `${upload.progress.percentage}%` }} />
                    </div>
                  )}
                </div>

                <div className={cn(CARD, 'p-5')}>
                  <SectionLabel
                    action={
                      <Link
                        href={`/advisory/obligations/create?client_id=${contract.client_id}&advisory_contract_id=${contract.id}`}
                        className={cn(BTN.ghost, 'px-3 py-1.5 text-[12.5px]')}
                      >
                        <Plus className="size-3.5" />
                        التزام
                      </Link>
                    }
                  >
                    <span className="inline-flex items-center gap-2">
                      <CalendarClock className="size-4 text-[#8a94a6]" />
                      الالتزامات المرتبطة
                    </span>
                  </SectionLabel>

                  <Deferred data="obligations" fallback={<TabSkeleton rows={2} />}>
                    {!obligations?.length ? (
                      <p className="mt-3 text-[12.5px] text-[#8a94a6]">لا التزامات مرتبطة بهذا العقد.</p>
                    ) : (
                      <ul className="mt-3 space-y-2">
                        {obligations.map((o) => {
                          const due    = obligationDueRisk(o.due_date, o.status)
                          const status = obligationStatus(o.status)
                          return (
                            <li key={o.id} className={cn(CARD_QUIET, 'p-3')}>
                              <div className="flex items-start justify-between gap-2">
                                <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-[#16233f]">{o.title}</span>
                                <Badge tone={status.tone}>{status.label}</Badge>
                              </div>
                              <div className="mt-1 flex flex-wrap items-center gap-2 text-[12px] text-[#8a94a6]">
                                <span dir="ltr" className="tabular-nums">{fmtCalendar(o.due_date)}</span>
                                {due.text && <span className={cn('rounded-full px-2 py-0.5 font-bold', due.tone)}>{due.text}</span>}
                                {o.recurrence !== 'none' && <span>{recurrenceLabel(o.recurrence)}</span>}
                              </div>
                            </li>
                          )
                        })}
                      </ul>
                    )}
                  </Deferred>
                </div>

                {contract.notes && (
                  <div className={cn(CARD, 'p-5')}>
                    <SectionLabel>ملاحظات</SectionLabel>
                    <p className="mt-2 whitespace-pre-line text-[13px] leading-relaxed text-[#5b6677]">{contract.notes}</p>
                  </div>
                )}

                <div className={cn(CARD, 'p-5')}>
                  <SectionLabel>الشركة</SectionLabel>
                  <div className="mt-3 space-y-3">
                    <KV label="الاسم">{clientLabel(contract.client)}</KV>
                    <KV label="مهلة التنبيه">{contract.reminder_days} يوماً قبل الموعد</KV>
                    {can.viewCompany && (
                      <Link
                        href={`/advisory/companies/${contract.client_id}`}
                        className={cn(BTN.ghost, 'w-full justify-center px-3 py-2 text-[12.5px]')}
                      >
                        <Building2 className="size-3.5" />
                        الملف القانوني للشركة
                      </Link>
                    )}
                  </div>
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
