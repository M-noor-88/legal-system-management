import { useState } from 'react'
import { Head, router, useForm } from '@inertiajs/react'
import {
  FileCheck, Pencil, Check, X, Ban, User as UserIcon, Scale, Wallet, Save,
  ScrollText, ListChecks, ChevronLeft, CalendarCheck2,
} from 'lucide-react'
import { motion } from 'framer-motion'
import AppLayout from '@/Layouts/AppLayout'
import { PageWrapper } from '@/Components/shared/PageWrapper'
import { Breadcrumb } from '@/Components/shared/Breadcrumb'
import { Input, Textarea } from '@/Components/ui/FormField'
import {
  CARD, T, BTN, STACK, RISE, PageShell, PageHead, Hero, HeroAmount,
  Badge, CardHead, KV, FieldCard,
} from '@/Components/shared/DetailKit'
import { cn } from '@/lib/utils'
import {
  CONTRACT_STATUS_LABELS, INSTALLMENT_STATUS_LABELS, formatMoney,
} from '@/lib/contracts'
import { useLookup } from '@/lib/lookups'
import type { FeeContract, ContractInstallment, Client, LegalCase } from '@/types/models'
import type { ContractStatus, InstallmentStatus } from '@/types/enums'
import type { PageProps } from '@/types/inertia'

interface Props extends PageProps {
  contract: FeeContract & {
    client?: Client
    case?:   Pick<LegalCase, 'id' | 'case_number' | 'subject'>
    installments?: ContractInstallment[]
  }
  can: { update: boolean; approve: boolean; reject: boolean; cancel: boolean }
}

const STATUS_TONE: Record<ContractStatus, string> = {
  pending_approval: T.warning,
  active:           T.success,
  rejected:         T.danger,
  completed:        T.info,
  cancelled:        T.neutral,
}

const INSTALLMENT_TONE: Record<InstallmentStatus, string> = {
  pending:  T.neutral,
  invoiced: T.warning,
  paid:     T.success,
}

export default function ContractShow({ contract, can }: Props) {
  const contractType = useLookup('contract_type')
  const installments = contract.installments ?? []
  const isPending = contract.status === 'pending_approval'
  const isActive  = contract.status === 'active'

  // Who approved, and through which door — never the client's name for an office entry.
  const approval = contract.approved_via === 'office'
    ? { label: `اعتُمد من المكتب بواسطة ${contract.approver?.name ?? '—'}`, at: contract.approved_at ?? null }
    : contract.client_approved_at
      ? { label: 'اعتمده العميل عبر البوابة', at: contract.client_approved_at }
      : null

  const netTotal   = installments.reduce((s, i) => s + parseFloat(i.amount_before_tax), 0)
  const taxTotal   = installments.reduce((s, i) => s + parseFloat(i.tax_amount), 0)
  const grandTotal = installments.reduce((s, i) => s + parseFloat(i.total_amount), 0)

  const [editingId, setEditingId] = useState<string | null>(null)
  const [editCondition, setEditCondition] = useState('')
  const [editDate, setEditDate] = useState('')

  function startEdit(inst: ContractInstallment) {
    setEditingId(inst.id)
    setEditCondition(inst.due_condition ?? '')
    setEditDate(inst.due_date ? inst.due_date.slice(0, 10) : '')
  }

  function saveEdit(inst: ContractInstallment) {
    router.patch(`/finance/contracts/${contract.id}/installments/${inst.id}`, {
      due_condition: editCondition,
      due_date:      editDate || null,
    }, { preserveScroll: true, onSuccess: () => setEditingId(null) })
  }

  function confirmAction(message: string, url: string) {
    if (confirm(message)) router.post(url, {}, { preserveScroll: true })
  }

  // Rejecting from the office needs a reason, like the portal does.
  const [rejecting, setRejecting] = useState(false)
  const rejectForm = useForm({ rejection_reason: '' })

  function submitReject(e: React.FormEvent) {
    e.preventDefault()
    rejectForm.post(`/finance/contracts/${contract.id}/reject`, {
      preserveScroll: true,
      onSuccess: () => setRejecting(false),
    })
  }

  // An unpaid installment whose date has passed — read-only, from due_date.
  const today = new Date().toISOString().slice(0, 10)
  const isLate = (inst: ContractInstallment) =>
    isActive && inst.status !== 'paid' && !!inst.due_date && inst.due_date.slice(0, 10) < today

  return (
    <AppLayout>
      <Head title={contract.contract_number} />
      <PageWrapper>
        <PageShell>
          <Breadcrumb
            items={[
              { label: 'الرئيسية', href: '/dashboard' },
              { label: 'العقود', href: '/finance/contracts' },
              { label: contract.contract_number },
            ]}
          />

          <PageHead
            icon={<FileCheck className="size-6" />}
            title="تفاصيل عقد الأتعاب"
            subtitle={contract.case ? `قضية ${contract.case.case_number}` : 'عقد أتعاب'}
            actions={
              <>
                {can.approve && isPending && (
                  <button className={BTN.gold} onClick={() => confirmAction('اعتماد العقد وجعله سارياً؟', `/finance/contracts/${contract.id}/approve`)}>
                    <Check className="size-4" />
                    اعتماد العقد
                  </button>
                )}
                {can.reject && isPending && (
                  <button className={BTN.ghost} onClick={() => setRejecting(true)}>
                    <X className="size-4" />
                    رفض
                  </button>
                )}
                {can.update && isPending && (
                  <button className={BTN.primary} onClick={() => router.visit(`/finance/contracts/${contract.id}/edit`)}>
                    <Pencil className="size-4" />
                    تعديل
                  </button>
                )}
                {can.cancel && (isPending || isActive) && (
                  <button className={BTN.danger} onClick={() => confirmAction('إلغاء هذا العقد؟ لا يمكن التراجع.', `/finance/contracts/${contract.id}/cancel`)}>
                    <Ban className="size-4" />
                    إلغاء العقد
                  </button>
                )}
              </>
            }
          />

          <motion.div variants={STACK} initial="initial" animate="animate" className="space-y-5">

            {rejecting && can.reject && isPending && (
              <motion.form variants={RISE} onSubmit={submitReject} className={cn(CARD, 'space-y-3 p-5')}>
                <label htmlFor="rejection_reason" className="block text-[13px] font-semibold text-[#1e2f54]">
                  سبب الرفض <span className="text-[#d24a4a]">*</span>
                </label>
                <Textarea
                  id="rejection_reason"
                  rows={3}
                  value={rejectForm.data.rejection_reason}
                  onChange={(e) => rejectForm.setData('rejection_reason', e.target.value)}
                  placeholder="سجّل سبب رفض العميل للعقد كما أبلغ به المكتب…"
                  error={!!rejectForm.errors.rejection_reason}
                />
                {rejectForm.errors.rejection_reason && <p className="text-xs text-[#d24a4a]">{rejectForm.errors.rejection_reason}</p>}
                <div className="flex flex-wrap gap-2.5">
                  <button type="submit" disabled={rejectForm.processing || !rejectForm.data.rejection_reason.trim()} className={BTN.danger}>
                    <X className="size-4" />
                    تأكيد الرفض
                  </button>
                  <button type="button" onClick={() => { setRejecting(false); rejectForm.reset(); rejectForm.clearErrors() }} className={BTN.ghost}>
                    تراجع
                  </button>
                </div>
              </motion.form>
            )}

            {/* Hero */}
            <motion.div variants={RISE}>
              <Hero
                icon={<FileCheck className="size-8" />}
                title={`عقد الأتعاب ${contract.contract_number}`}
                badges={
                  <>
                    <Badge tone={STATUS_TONE[contract.status] ?? T.neutral}>{CONTRACT_STATUS_LABELS[contract.status] ?? contract.status}</Badge>
                    <Badge tone={T.neutral}>{contractType.label(contract.type)}</Badge>
                  </>
                }
                aside={<HeroAmount label="الإجمالي الكلي (شامل الضريبة)" value={grandTotal} />}
              />
            </motion.div>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">

              {/* Schedule */}
              <motion.div variants={RISE} className={cn(CARD, 'lg:col-span-2')}>
                <CardHead
                  icon={<ListChecks className="size-[18px]" />}
                  title="جدول الدفعات"
                  action={<span className="text-[12.5px] text-[#8a94a6]">{installments.length} دفعة</span>}
                />
                <div className="p-5">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-[#e3e8f0] text-[12px] uppercase text-[#8a94a6]">
                          <th className="px-3 py-2.5 text-right font-semibold">#</th>
                          <th className="px-3 py-2.5 text-right font-semibold">شرط الاستحقاق</th>
                          <th className="px-3 py-2.5 text-right font-semibold">الاستحقاق</th>
                          <th className="px-3 py-2.5 text-right font-semibold">الإجمالي</th>
                          <th className="px-3 py-2.5 text-right font-semibold">الحالة</th>
                          {can.update && <th className="px-3 py-2.5" />}
                        </tr>
                      </thead>
                      <tbody>
                        {installments.map((inst) => {
                          const editing = editingId === inst.id
                          const canEditRow = can.update && inst.status === 'pending'
                          return (
                            <tr key={inst.id} className="border-b border-[#eef1f6] transition-colors hover:bg-[#fafbfd]">
                              <td className="px-3 py-2.5 tabular-nums text-[#8a94a6]">{inst.installment_number}</td>
                              <td className="px-3 py-2.5 text-[#1c2434] max-w-[220px]">
                                {editing ? (
                                  <Input value={editCondition} onChange={(e) => setEditCondition(e.target.value)} className="h-8" />
                                ) : (
                                  inst.due_condition ?? '—'
                                )}
                              </td>
                              <td className="px-3 py-2.5 text-[#5b6677]">
                                {editing ? (
                                  <Input type="date" dir="ltr" value={editDate} onChange={(e) => setEditDate(e.target.value)} className="h-8 w-40" />
                                ) : inst.due_date ? (
                                  <span dir="ltr" className="tabular-nums">{new Date(inst.due_date).toLocaleDateString('ar-SA')}</span>
                                ) : '—'}
                              </td>
                              <td className="px-3 py-2.5 font-semibold tabular-nums text-[#16233f]" dir="ltr">{formatMoney(inst.total_amount)}</td>
                              <td className="px-3 py-2.5">
                                <Badge tone={INSTALLMENT_TONE[inst.status] ?? T.neutral}>{INSTALLMENT_STATUS_LABELS[inst.status] ?? inst.status}</Badge>
                                {isLate(inst) && <span className="ms-1.5"><Badge tone={T.danger}>متأخرة</Badge></span>}
                              </td>
                              {can.update && (
                                <td className="px-3 py-2.5 text-left">
                                  {editing ? (
                                    <div className="flex items-center gap-1">
                                      <button onClick={() => saveEdit(inst)} className="grid size-8 place-items-center rounded-lg text-[#1f9d6b] transition-colors hover:bg-[#e4f6ee]" title="حفظ">
                                        <Save className="size-4" />
                                      </button>
                                      <button onClick={() => setEditingId(null)} className="grid size-8 place-items-center rounded-lg text-[#8a94a6] transition-colors hover:bg-[#eef1f6]" title="إلغاء">
                                        <X className="size-4" />
                                      </button>
                                    </div>
                                  ) : canEditRow ? (
                                    <button onClick={() => startEdit(inst)} className="grid size-8 place-items-center rounded-lg text-[#8a94a6] transition-colors hover:bg-[#eef1f6] hover:text-[#27406f]" title="تعديل الدفعة">
                                      <Pencil className="size-4" />
                                    </button>
                                  ) : null}
                                </td>
                              )}
                            </tr>
                          )
                        })}
                      </tbody>
                      <tfoot>
                        <tr className="bg-[#fafbfd] font-bold text-[#1e2f54]">
                          <td className="px-3 py-2.5" colSpan={3}>الإجمالي</td>
                          <td className="px-3 py-2.5 tabular-nums" dir="ltr">{formatMoney(grandTotal)}</td>
                          <td colSpan={can.update ? 2 : 1} />
                        </tr>
                      </tfoot>
                    </table>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                    <Mini label="قبل الضريبة" value={netTotal} />
                    <Mini label="ضريبة القيمة المضافة 15%" value={taxTotal} />
                    <Mini label="الإجمالي" value={grandTotal} highlight />
                  </div>
                </div>
              </motion.div>

              {/* Side info */}
              <motion.div variants={RISE} className={cn(CARD, 'self-start')}>
                <CardHead icon={<UserIcon className="size-[18px]" />} title="معلومات العقد" />
                <div className="space-y-4 p-5">
                  <KV label="العميل">
                    <span className="inline-flex items-center gap-1.5">
                      <UserIcon className="size-3.5 text-[#8a94a6]" />
                      {contract.client?.name ?? '—'}
                    </span>
                  </KV>

                  {contract.case && (
                    <KV label="القضية المرتبطة">
                      <button
                        onClick={() => router.visit(`/cases/${contract.case!.id}`)}
                        className="group inline-flex items-center gap-1 rounded text-[#27406f] transition-colors hover:text-[#b8902a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9a227]/40"
                      >
                        <Scale className="size-3.5" />
                        <span dir="ltr" className="font-mono">{contract.case.case_number}</span>
                        <ChevronLeft className="size-3.5 opacity-0 transition-opacity group-hover:opacity-100" />
                      </button>
                      {contract.case.subject && <p className="mt-0.5 text-[12px] text-[#8a94a6]">{contract.case.subject}</p>}
                    </KV>
                  )}

                  <KV label="قيمة الأتعاب المُدخلة">
                    <span className="inline-flex items-center gap-1.5">
                      <Wallet className="size-3.5 text-[#8a94a6]" />
                      <span dir="ltr" className="tabular-nums">{formatMoney(contract.amount)} ريال</span>
                    </span>
                    <p className="mt-0.5 text-[12px] text-[#8a94a6]">{contract.tax_inclusive ? 'شاملة الضريبة' : 'غير شاملة الضريبة'}</p>
                  </KV>

                  {approval && (
                    <KV label="الاعتماد">
                      <span className="inline-flex items-center gap-1.5">
                        <CalendarCheck2 className="size-3.5 text-[#1f9d6b]" />
                        {approval.label}
                      </span>
                      {approval.at && (
                        <p className="mt-0.5 text-[12px] text-[#8a94a6]">
                          <span dir="ltr" className="tabular-nums">{new Date(approval.at).toLocaleDateString('ar-SA')}</span>
                        </p>
                      )}
                    </KV>
                  )}

                  {contract.terms && (
                    <div className="border-t border-[#eef1f6] pt-4">
                      <FieldCard icon={<ScrollText className="size-4" />} label="الشروط والبنود" accent={T.neutral}>
                        {contract.terms}
                      </FieldCard>
                    </div>
                  )}

                  {contract.status === 'rejected' && contract.rejection_reason && (
                    <div className="border-t border-[#eef1f6] pt-4">
                      <FieldCard icon={<X className="size-4" />} label="سبب الرفض" accent={T.danger}>
                        {contract.rejection_reason}
                      </FieldCard>
                    </div>
                  )}
                </div>
              </motion.div>

            </div>
          </motion.div>
        </PageShell>
      </PageWrapper>
    </AppLayout>
  )
}

function Mini({ label, value, highlight }: { label: string; value: number; highlight?: boolean }) {
  return (
    <div className={cn('rounded-lg border p-3', highlight ? 'border-[#c9a227]/40 bg-[#c9a227]/5' : 'border-[#e3e8f0] bg-[#fafbfd]')}>
      <p className="mb-0.5 text-[11.5px] text-[#8a94a6]">{label}</p>
      <p dir="ltr" className={cn('text-[14px] font-bold tabular-nums', highlight ? 'text-[#16233f]' : 'text-[#5b6677]')}>{formatMoney(value)}</p>
    </div>
  )
}
