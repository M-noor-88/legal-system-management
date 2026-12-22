import { useState } from 'react'
import { Head, Link, router, useForm } from '@inertiajs/react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  FileCheck, ArrowRight, Check, X, Scale, Receipt as ReceiptIcon, CircleCheckBig, CircleX, Info, ShieldCheck,
} from 'lucide-react'
import PortalLayout from '@/Layouts/PortalLayout'
import {
  CARD, T, BTN, RISE, STACK, Badge, CardHead, KV, Hero, InfoNote, Money, fmtDate,
} from '@/Components/portal/PortalKit'
import {
  CONTRACT_STATUS_LABELS, INSTALLMENT_STATUS_LABELS, formatMoney,
} from '@/lib/contracts'
import { useLookup } from '@/lib/lookups'
import { cn } from '@/lib/utils'
import type { FeeContract, ContractInstallment, LegalCase } from '@/types/models'

interface ContractDetail extends FeeContract {
  case?: Pick<LegalCase, 'id' | 'case_number' | 'subject'>
  installments?: ContractInstallment[]
}

interface Props {
  contract: ContractDetail
}

const CONTRACT_TONE: Record<string, string> = {
  pending_approval: T.gold, active: T.success, rejected: T.danger, completed: T.info, cancelled: T.neutral,
}
const INSTALLMENT_TONE: Record<string, string> = {
  pending: T.neutral, invoiced: T.warning, paid: T.success,
}

export default function PortalContractShow({ contract }: Props) {
  const contractType = useLookup('contract_type')
  const installments = contract.installments ?? []
  const isPending = contract.status === 'pending_approval'

  const netTotal   = installments.reduce((s, i) => s + parseFloat(i.amount_before_tax), 0)
  const taxTotal   = installments.reduce((s, i) => s + parseFloat(i.tax_amount), 0)
  const grandTotal = installments.reduce((s, i) => s + parseFloat(i.total_amount), 0)

  const [rejecting, setRejecting] = useState(false)
  const form = useForm({ rejection_reason: '' })

  function approve() {
    router.post(`/portal/contracts/${contract.id}/approve`, {}, { preserveScroll: true })
  }

  function submitReject(e: React.FormEvent) {
    e.preventDefault()
    if (!form.data.rejection_reason.trim()) return
    form.post(`/portal/contracts/${contract.id}/reject`, { preserveScroll: true })
  }

  return (
    <PortalLayout title="تفاصيل العقد">
      <Head title={contract.contract_number} />

      <Link href="/portal/contracts" className="mb-4 inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#5b6677] transition-colors hover:text-[#b8902a]">
        <ArrowRight className="size-4" />
        عودة إلى العقود
      </Link>

      <motion.div variants={STACK} initial="initial" animate="animate" className="space-y-5">
        {/* Hero */}
        <motion.div variants={RISE}>
          <Hero
            icon={<FileCheck className="size-8" />}
            title={<>عقد الأتعاب <span dir="ltr" className="font-mono text-[#dbb84e]">{contract.contract_number}</span></>}
            badges={<>
              <Badge tone={CONTRACT_TONE[contract.status] ?? T.neutral}>{CONTRACT_STATUS_LABELS[contract.status] ?? contract.status}</Badge>
              <Badge tone={T.neutral}>{contractType.label(contract.type)}</Badge>
            </>}
            aside={
              <div className="text-center text-white sm:border-s sm:border-white/15 sm:ps-5">
                <div className="text-[11px] text-white/60">الإجمالي (شامل الضريبة)</div>
                <div dir="ltr" className="text-[26px] font-extrabold leading-tight text-white">{formatMoney(grandTotal)}</div>
                <div className="text-[11px] text-[#dbb84e]">ريال سعودي</div>
              </div>
            }
          />
        </motion.div>

        {/* Approval action (Gap #1) */}
        {isPending && (
          <motion.div variants={RISE} className={cn(CARD, 'overflow-hidden border-[#c9a227]/40')}>
            <CardHead icon={<ShieldCheck className="size-[18px]" />} title="مراجعة العقد والموافقة" iconClass="bg-[#f6edd2] text-[#b8902a]" />
            <div className="space-y-4 p-5">
              <InfoNote tone={T.gold} icon={<Info className="size-[18px]" />}>
                هذا العقد بانتظار موافقتك. يُرجى مراجعة بنود العقد وجدول الدفعات أدناه، ثم اعتماد العقد ليصبح سارياً، أو رفضه مع ذكر السبب لإعادة التفاوض.
              </InfoNote>

              {!rejecting ? (
                <div className="flex flex-wrap gap-2.5">
                  <button onClick={approve} disabled={form.processing} className={BTN.gold}>
                    <Check className="size-4" />
                    اعتماد العقد
                  </button>
                  <button onClick={() => setRejecting(true)} className={BTN.ghost}>
                    <X className="size-4" />
                    رفض العقد
                  </button>
                </div>
              ) : (
                <form onSubmit={submitReject} className="space-y-3">
                  <div>
                    <label htmlFor="rejection_reason" className="mb-1.5 block text-[13px] font-semibold text-[#1e2f54]">سبب الرفض <span className="text-[#d24a4a]">*</span></label>
                    <textarea
                      id="rejection_reason"
                      value={form.data.rejection_reason}
                      onChange={(e) => form.setData('rejection_reason', e.target.value)}
                      rows={3}
                      placeholder="اذكر سبب رفضك للعقد ليتمكن المكتب من إعادة التفاوض…"
                      className="w-full rounded-lg border border-[#e3e8f0] bg-white px-3 py-2.5 text-sm text-[#1c2434] transition-colors focus:border-[#d24a4a] focus:outline-none focus:ring-2 focus:ring-[#d24a4a]/15"
                    />
                    {form.errors.rejection_reason && <p className="mt-1 text-xs text-[#d24a4a]">{form.errors.rejection_reason}</p>}
                  </div>
                  <div className="flex flex-wrap gap-2.5">
                    <button type="submit" disabled={form.processing || !form.data.rejection_reason.trim()} className={BTN.danger}>
                      <X className="size-4" />
                      تأكيد الرفض
                    </button>
                    <button type="button" onClick={() => { setRejecting(false); form.reset(); form.clearErrors() }} className={BTN.ghost}>
                      تراجع
                    </button>
                  </div>
                </form>
              )}
            </div>
          </motion.div>
        )}

        {/* Status notes for non-pending contracts */}
        {contract.status === 'active' && (
          <motion.div variants={RISE}>
            <InfoNote tone={T.success} icon={<CircleCheckBig className="size-[18px]" />}>
              تم اعتماد هذا العقد{contract.client_approved_at ? ` بتاريخ ${fmtDate(contract.client_approved_at)}` : ''} وأصبح سارياً.
            </InfoNote>
          </motion.div>
        )}
        {contract.status === 'rejected' && (
          <motion.div variants={RISE}>
            <InfoNote tone={T.danger} icon={<CircleX className="size-[18px]" />}>
              تم رفض هذا العقد.{contract.rejection_reason ? ` السبب: ${contract.rejection_reason}` : ''}
            </InfoNote>
          </motion.div>
        )}
        {contract.status === 'completed' && (
          <motion.div variants={RISE}>
            <InfoNote tone={T.info} icon={<CircleCheckBig className="size-[18px]" />}>
              اكتمل هذا العقد وتم سداد جميع دفعاته. شكراً لك.
            </InfoNote>
          </motion.div>
        )}

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {/* Schedule */}
          <motion.div variants={RISE} className={cn(CARD, 'lg:col-span-2')}>
            <CardHead icon={<ReceiptIcon className="size-[18px]" />} title="جدول الدفعات"
              action={<span className="text-[12.5px] text-[#8a94a6]">{installments.length} دفعة</span>} />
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
                    </tr>
                  </thead>
                  <tbody>
                    {installments.map((inst) => (
                      <tr key={inst.id} className="border-b border-[#eef1f6]">
                        <td className="px-3 py-2.5 tabular-nums text-[#8a94a6]">{inst.installment_number}</td>
                        <td className="px-3 py-2.5 text-[#1c2434]">{inst.due_condition ?? '—'}</td>
                        <td className="px-3 py-2.5 text-[#5b6677]">{inst.due_date ? fmtDate(inst.due_date) : '—'}</td>
                        <td className="px-3 py-2.5 font-semibold tabular-nums text-[#16233f]" dir="ltr">{formatMoney(inst.total_amount)}</td>
                        <td className="px-3 py-2.5">
                          <Badge tone={INSTALLMENT_TONE[inst.status] ?? T.neutral}>{INSTALLMENT_STATUS_LABELS[inst.status] ?? inst.status}</Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-[#fafbfd] font-bold text-[#1e2f54]">
                      <td className="px-3 py-2.5" colSpan={3}>الإجمالي</td>
                      <td className="px-3 py-2.5 tabular-nums" dir="ltr">{formatMoney(grandTotal)}</td>
                      <td />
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
            <CardHead icon={<FileCheck className="size-[18px]" />} title="معلومات العقد" />
            <div className="space-y-4 p-5">
              <KV label="نوع العقد">{contractType.label(contract.type)}</KV>
              <KV label="قيمة الأتعاب">
                <span dir="ltr"><Money value={contract.amount} /></span> ريال
                <span className="ms-1 text-[12px] font-normal text-[#8a94a6]">({contract.tax_inclusive ? 'شاملة الضريبة' : 'غير شاملة الضريبة'})</span>
              </KV>
              {contract.case && (
                <KV label="القضية المرتبطة">
                  <Link href={`/portal/cases/${contract.case.id}`} className="inline-flex items-center gap-1.5 text-[#27406f] hover:text-[#b8902a]">
                    <Scale className="size-3.5" />
                    <span dir="ltr" className="font-mono">{contract.case.case_number}</span>
                  </Link>
                  {contract.case.subject && <p className="mt-0.5 text-[12px] font-normal text-[#8a94a6]">{contract.case.subject}</p>}
                </KV>
              )}
              {contract.terms && (
                <div className="border-t border-[#eef1f6] pt-3">
                  <div className="mb-1 text-[12.5px] text-[#8a94a6]">الشروط والبنود</div>
                  <p className="whitespace-pre-line text-[13.5px] leading-relaxed text-[#1c2434]">{contract.terms}</p>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      </motion.div>
    </PortalLayout>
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
