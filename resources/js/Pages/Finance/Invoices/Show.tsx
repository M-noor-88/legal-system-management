import { useState } from 'react'
import { Head, router, useForm } from '@inertiajs/react'
import { motion } from 'framer-motion'
import {
  Receipt as ReceiptIcon, Download, Ban, Wallet, User as UserIcon, FileCheck, Calendar,
  ChevronLeft, ListChecks, ScrollText, Paperclip, FileText,
} from 'lucide-react'
import AppLayout from '@/Layouts/AppLayout'
import { PageWrapper } from '@/Components/shared/PageWrapper'
import { Breadcrumb } from '@/Components/shared/Breadcrumb'
import { Button } from '@/Components/ui/Button'
import { Modal } from '@/Components/ui/Modal'
import { FormField, Input, Select, Textarea } from '@/Components/ui/FormField'
import {
  CARD, T, BTN, STACK, RISE, PageShell, PageHead, Hero, HeroAmount, Badge, CardHead, KV, FieldCard,
} from '@/Components/shared/DetailKit'
import { cn } from '@/lib/utils'
import { INVOICE_STATUS_LABELS, formatMoney } from '@/lib/invoices'
import { useLookup } from '@/lib/lookups'
import type { Invoice, InvoiceItem, Receipt, Client, FeeContract, User, PaymentProof } from '@/types/models'
import type { PageProps } from '@/types/inertia'

type ReceiptRow = Receipt & { recorder?: Pick<User, 'id' | 'name'> }

interface InvoiceDetail extends Omit<Invoice, 'client' | 'items' | 'receipts'> {
  client?:   Client
  items?:    InvoiceItem[]
  contract?: Pick<FeeContract, 'id' | 'contract_number'>
  receipts?: ReceiptRow[]
}

interface Props extends PageProps {
  invoice: InvoiceDetail
  proofs?: PaymentProof[]
  can: { registerReceipt: boolean; cancel: boolean }
}

function fmtSize(bytes: number): string {
  if (bytes >= 1_048_576) return `${(bytes / 1_048_576).toFixed(1)} م.ب`
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} ك.ب`
  return `${bytes} بايت`
}

const INVOICE_TONE: Record<string, string> = {
  draft: T.neutral, sent: T.info, partially_paid: T.warning, paid: T.success, overdue: T.danger,
}

const today = () => new Date().toISOString().slice(0, 10)

export default function InvoiceShow({ invoice, proofs = [], can }: Props) {
  const paymentMethods = useLookup('payment_method')
  const items    = invoice.items ?? []
  const receipts = invoice.receipts ?? []

  const total     = parseFloat(invoice.total)
  const paid      = receipts.reduce((s, r) => s + parseFloat(r.amount_collected), 0)
  const remaining = Math.max(0, Math.round((total - paid) * 100) / 100)
  const isPaid    = invoice.status === 'paid'

  // `?receipt=1` — the client file's «تسجيل سند» lands here with the dialog
  // already open, under the very same gate as the button below.
  const [modalOpen, setModalOpen] = useState(() =>
    can.registerReceipt && !isPaid && remaining > 0
    && new URLSearchParams(window.location.search).get('receipt') === '1')

  const form = useForm({
    invoice_id:       invoice.id,
    amount_collected: remaining ? String(remaining) : '',
    payment_method:   'bank_transfer',
    paid_at:          today(),
    reference_number: '',
    notes:            '',
  })

  function submitReceipt(e: React.FormEvent) {
    e.preventDefault()
    form.post('/finance/receipts', { onSuccess: () => setModalOpen(false) })
  }

  function cancelInvoice() {
    if (confirm(`إلغاء الفاتورة ${invoice.invoice_number}؟ لا يمكن التراجع (إلغاء فقط — لا حذف).`)) {
      router.delete(`/finance/invoices/${invoice.id}`)
    }
  }

  return (
    <AppLayout>
      <Head title={invoice.invoice_number} />
      <PageWrapper>
        <PageShell>
          <Breadcrumb
            items={[
              { label: 'الرئيسية', href: '/dashboard' },
              { label: 'الفواتير', href: '/finance/invoices' },
              { label: invoice.invoice_number },
            ]}
          />

          <PageHead
            icon={<ReceiptIcon className="size-6" />}
            title="تفاصيل الفاتورة"
            subtitle={invoice.contract ? `العقد ${invoice.contract.contract_number}` : 'فاتورة ضريبية'}
            actions={
              <>
                <button className={BTN.ghost} onClick={() => window.open(`/finance/invoices/${invoice.id}/pdf`, '_blank')}>
                  <Download className="size-4" />
                  تنزيل PDF
                </button>
                {can.registerReceipt && !isPaid && remaining > 0 && (
                  <button className={BTN.gold} onClick={() => setModalOpen(true)}>
                    <Wallet className="size-4" />
                    تسجيل سند قبض
                  </button>
                )}
                {can.cancel && receipts.length === 0 && (
                  <button className={BTN.danger} onClick={cancelInvoice}>
                    <Ban className="size-4" />
                    إلغاء الفاتورة
                  </button>
                )}
              </>
            }
          />

          <motion.div variants={STACK} initial="initial" animate="animate" className="space-y-5">

            {/* Hero */}
            <motion.div variants={RISE}>
              <Hero
                icon={<ReceiptIcon className="size-8" />}
                title={`الفاتورة ${invoice.invoice_number}`}
                badges={
                  <>
                    <Badge tone={INVOICE_TONE[invoice.status] ?? T.neutral}>{INVOICE_STATUS_LABELS[invoice.status] ?? invoice.status}</Badge>
                    {remaining > 0 && !isPaid && <Badge tone={T.warning}>المتبقي {formatMoney(remaining)} ريال</Badge>}
                    {invoice.contract && <Badge tone={T.neutral}>العقد {invoice.contract.contract_number}</Badge>}
                  </>
                }
                aside={<HeroAmount label="الإجمالي المستحق (شامل الضريبة)" value={invoice.total} />}
              />
            </motion.div>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
              {/* Items + totals */}
              <motion.div variants={RISE} className={cn(CARD, 'lg:col-span-2')}>
                <CardHead icon={<ListChecks className="size-[18px]" />} title="بنود الفاتورة"
                  action={<span className="text-[12.5px] text-[#8a94a6]">{items.length} بند</span>} />
                <div className="p-5">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-[#e3e8f0] text-[12px] uppercase text-[#8a94a6]">
                          <th className="px-3 py-2.5 text-right font-semibold">البند</th>
                          <th className="px-3 py-2.5 text-right font-semibold">الكمية</th>
                          <th className="px-3 py-2.5 text-right font-semibold">سعر الوحدة</th>
                          <th className="px-3 py-2.5 text-right font-semibold">الإجمالي</th>
                        </tr>
                      </thead>
                      <tbody>
                        {items.map((item) => (
                          <tr key={item.id} className="border-b border-[#eef1f6]">
                            <td className="px-3 py-2.5 text-[#1c2434]">{item.description}</td>
                            <td className="px-3 py-2.5 tabular-nums text-[#5b6677]" dir="ltr">{Number(item.quantity)}</td>
                            <td className="px-3 py-2.5 tabular-nums text-[#5b6677]" dir="ltr">{formatMoney(item.unit_price)}</td>
                            <td className="px-3 py-2.5 font-semibold tabular-nums text-[#16233f]" dir="ltr">{formatMoney(item.total)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                    <Mini label="قبل الضريبة" value={parseFloat(invoice.subtotal)} />
                    <Mini label="ضريبة القيمة المضافة 15%" value={parseFloat(invoice.tax_amount)} />
                    <Mini label="الإجمالي المستحق" value={total} highlight />
                  </div>
                </div>
              </motion.div>

              {/* Side info */}
              <motion.div variants={RISE} className={cn(CARD, 'self-start')}>
                <CardHead icon={<Calendar className="size-[18px]" />} title="معلومات الفاتورة" />
                <div className="space-y-4 p-5">
                  <KV label="العميل">
                    <span className="inline-flex items-center gap-1.5">
                      <UserIcon className="size-3.5 text-[#8a94a6]" />
                      {invoice.client?.name ?? '—'}
                    </span>
                  </KV>
                  <KV label="تاريخ الإصدار">
                    <span dir="ltr" className="tabular-nums">{invoice.issued_at ? new Date(invoice.issued_at).toLocaleDateString('ar-SA') : '—'}</span>
                  </KV>
                  <KV label="تاريخ الاستحقاق">
                    <span dir="ltr" className="tabular-nums">{invoice.due_at ? new Date(invoice.due_at).toLocaleDateString('ar-SA') : '—'}</span>
                  </KV>
                  {invoice.contract && (
                    <KV label="العقد المرتبط">
                      <button
                        onClick={() => router.visit(`/finance/contracts/${invoice.contract!.id}`)}
                        className="group inline-flex items-center gap-1 rounded font-mono text-[#27406f] transition-colors hover:text-[#b8902a]"
                        dir="ltr"
                      >
                        <FileCheck className="size-3.5" />
                        {invoice.contract.contract_number}
                        <ChevronLeft className="size-3.5 opacity-0 transition-opacity group-hover:opacity-100" />
                      </button>
                    </KV>
                  )}

                  <div className="border-t border-[#eef1f6] pt-3">
                    <div className="mb-1 flex items-center justify-between text-[13px]">
                      <span className="text-[#8a94a6]">المدفوع</span>
                      <span className="font-bold text-[#1f9d6b]" dir="ltr">{formatMoney(paid)} ريال</span>
                    </div>
                    <div className="flex items-center justify-between text-[13px]">
                      <span className="text-[#8a94a6]">المتبقّي</span>
                      <span className={cn('font-bold', remaining > 0 ? 'text-[#d24a4a]' : 'text-[#1f9d6b]')} dir="ltr">{formatMoney(remaining)} ريال</span>
                    </div>
                  </div>

                  {invoice.notes && (
                    <div className="border-t border-[#eef1f6] pt-4">
                      <FieldCard icon={<ScrollText className="size-4" />} label="ملاحظات" accent={T.neutral}>
                        {invoice.notes}
                      </FieldCard>
                    </div>
                  )}
                </div>
              </motion.div>
            </div>

            {/* Receipts */}
            <motion.div variants={RISE} className={CARD}>
              <CardHead icon={<Wallet className="size-[18px]" />} title="سندات القبض"
                action={<span className="text-[12.5px] text-[#8a94a6]">{receipts.length} سند</span>} />
              <div className="p-5">
                {receipts.length === 0 ? (
                  <p className="py-4 text-center text-sm text-[#8a94a6]">لم يُسجَّل أي سداد على هذه الفاتورة بعد</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-[#e3e8f0] text-[12px] uppercase text-[#8a94a6]">
                          <th className="px-3 py-2.5 text-right font-semibold">رقم السند</th>
                          <th className="px-3 py-2.5 text-right font-semibold">المبلغ</th>
                          <th className="px-3 py-2.5 text-right font-semibold">طريقة السداد</th>
                          <th className="px-3 py-2.5 text-right font-semibold">التاريخ</th>
                          <th className="px-3 py-2.5 text-right font-semibold">سجّله</th>
                        </tr>
                      </thead>
                      <tbody>
                        {receipts.map((r) => (
                          <tr key={r.id} className="border-b border-[#eef1f6]">
                            <td className="px-3 py-2.5 font-mono text-xs text-[#1e2f54]" dir="ltr">{r.receipt_number}</td>
                            <td className="px-3 py-2.5 font-semibold tabular-nums text-[#16233f]" dir="ltr">{formatMoney(r.amount_collected)}</td>
                            <td className="px-3 py-2.5 text-[#5b6677]">{paymentMethods.label(r.payment_method)}</td>
                            <td className="px-3 py-2.5 tabular-nums text-[#8a94a6]" dir="ltr">{r.paid_at ? new Date(r.paid_at).toLocaleDateString('ar-SA') : '—'}</td>
                            <td className="px-3 py-2.5 text-[#5b6677]">{r.recorder?.name ?? '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </motion.div>

            {/* Client payment proofs — uploaded from the portal to confirm payment */}
            <motion.div variants={RISE} className={CARD}>
              <CardHead icon={<Paperclip className="size-[18px]" />} title="إثباتات الدفع من العميل" iconClass="bg-[#e6f0fb] text-[#2f76c4]"
                action={<span className="text-[12.5px] text-[#8a94a6]">{proofs.length}</span>} />
              <div className="p-5">
                {proofs.length === 0 ? (
                  <p className="py-4 text-center text-sm text-[#8a94a6]">لم يرفع العميل أي إثبات دفع بعد</p>
                ) : (
                  <div className="space-y-2.5">
                    {proofs.map((p) => (
                      <a
                        key={p.id}
                        href={`/finance/invoices/${invoice.id}/proofs/${p.id}/download`}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center justify-between gap-3 rounded-xl border border-[#eef1f6] bg-[#fafbfd] p-3.5 transition-colors hover:border-[#2f76c4]/40 hover:bg-white"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#e6f0fb] text-[#2f76c4]">
                            <FileText className="size-[18px]" />
                          </span>
                          <div className="min-w-0">
                            <div className="truncate text-[13px] font-semibold text-[#1c2434]">{p.original_name}</div>
                            <div className="mt-0.5 text-[11.5px] text-[#8a94a6]">
                              {fmtSize(p.file_size)} · {p.created_at ? new Date(p.created_at).toLocaleDateString('ar-SA') : ''}{p.note ? ` · ${p.note}` : ''}
                            </div>
                          </div>
                        </div>
                        <Download className="size-4 shrink-0 text-[#8a94a6]" />
                      </a>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        </PageShell>
      </PageWrapper>

      {/* Register receipt modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="تسجيل سند قبض"
        subtitle={`الفاتورة ${invoice.invoice_number} — المتبقي ${formatMoney(remaining)} ريال`}
      >
        <form onSubmit={submitReceipt} className="space-y-4">
          <FormField label="المبلغ المحصّل (ريال)" required error={form.errors.amount_collected}
            helper={`الحد الأقصى ${formatMoney(remaining)} ريال`}>
            <Input type="number" min="0.01" step="0.01" dir="ltr" value={form.data.amount_collected}
              onChange={(e) => form.setData('amount_collected', e.target.value)} error={!!form.errors.amount_collected} />
          </FormField>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="طريقة السداد" required error={form.errors.payment_method}>
              <Select value={form.data.payment_method} onChange={(e) => form.setData('payment_method', e.target.value)} error={!!form.errors.payment_method}>
                {paymentMethods.options.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
              </Select>
            </FormField>

            <FormField label="تاريخ السداد" required error={form.errors.paid_at}>
              <Input type="date" dir="ltr" value={form.data.paid_at} onChange={(e) => form.setData('paid_at', e.target.value)} error={!!form.errors.paid_at} />
            </FormField>
          </div>

          <FormField label="رقم العملية / المرجع" error={form.errors.reference_number}
            helper="رقم التحويل البنكي أو مرجع العملية (اختياري)">
            <Input dir="ltr" value={form.data.reference_number} onChange={(e) => form.setData('reference_number', e.target.value)}
              placeholder="SA20261234567890" error={!!form.errors.reference_number} />
          </FormField>

          <FormField label="ملاحظات" error={form.errors.notes}>
            <Textarea value={form.data.notes} onChange={(e) => form.setData('notes', e.target.value)} rows={2} />
          </FormField>

          <div className="flex items-center gap-3 border-t border-slate-100 pt-4">
            <Button type="submit" variant="gold" isLoading={form.processing}>
              <Wallet className="size-4" />
              حفظ السند
            </Button>
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>إلغاء</Button>
          </div>
        </form>
      </Modal>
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
