import { Head, useForm } from '@inertiajs/react'
import { motion } from 'framer-motion'
import { Wallet, Save, BadgeDollarSign } from 'lucide-react'
import AppLayout from '@/Layouts/AppLayout'
import { PageWrapper } from '@/Components/shared/PageWrapper'
import { Breadcrumb } from '@/Components/shared/Breadcrumb'
import { FormField, Input, Select, Textarea } from '@/Components/ui/FormField'
import { STACK, RISE, PageShell, PageHead, FormSection, FormActions } from '@/Components/shared/DetailKit'
import { formatMoney } from '@/lib/invoices'
import { useLookup } from '@/lib/lookups'
import type { PageProps } from '@/types/inertia'

interface InvoiceOption {
  id:             string
  invoice_number: string
  client_id:      string
  client_name:    string | null
  total:          string
  remaining:      number
}

interface Props extends PageProps {
  /** The most urgent unpaid invoices (by due date), at most one page. */
  invoices: InvoiceOption[]
  /** More unpaid invoices exist than the list shows. */
  truncated?: boolean
  filters?: { client_id?: string | null; invoice_id?: string | null }
}

const today = () => new Date().toISOString().slice(0, 10)

export default function ReceiptCreate({ invoices, truncated = false, filters }: Props) {
  const paymentMethods = useLookup('payment_method')
  const preselected = invoices.find((i) => i.id === filters?.invoice_id)
  const { data, setData, post, processing, errors } = useForm({
    invoice_id:       preselected?.id ?? '',
    amount_collected: preselected ? String(preselected.remaining) : '',
    payment_method:   'bank_transfer',
    paid_at:          today(),
    reference_number: '',
    notes:            '',
  })

  const selectedInvoice = invoices.find((i) => i.id === data.invoice_id)

  function handleInvoiceChange(invoiceId: string) {
    const invoice = invoices.find((i) => i.id === invoiceId)
    setData((prev) => ({
      ...prev,
      invoice_id:       invoiceId,
      amount_collected: invoice ? String(invoice.remaining) : '',
    }))
  }

  function submit(e: React.FormEvent) {
    e.preventDefault()
    post('/finance/receipts')
  }

  return (
    <AppLayout>
      <Head title="تسجيل سند قبض" />
      <PageWrapper>
        <PageShell>
          <Breadcrumb
            items={[
              { label: 'الرئيسية', href: '/dashboard' },
              { label: 'سندات القبض', href: '/finance/receipts' },
              { label: 'سند جديد' },
            ]}
          />

          <PageHead
            icon={<Wallet className="size-6" />}
            title="تسجيل سند قبض"
            subtitle="سجّل دفعة محصّلة على فاتورة — تتحدّث حالة الفاتورة تلقائياً"
          />

          <form onSubmit={submit}>
            <motion.div variants={STACK} initial="initial" animate="animate" className="space-y-5">
              <motion.div variants={RISE}>
                <FormSection icon={<BadgeDollarSign className="size-[18px]" />} title="بيانات الدفعة" description="اختر الفاتورة والمبلغ المحصّل وطريقة السداد" iconClass="bg-[#f6edd2] text-[#b8902a]">
                  <div className="space-y-4">
                    <FormField label="الفاتورة" required error={errors.invoice_id}
                      helper={truncated ? 'تظهر أقرب الفواتير استحقاقاً فقط — لسداد فاتورة أخرى افتحها واضغط «تسجيل سند قبض» من صفحتها' : undefined}>
                      <Select value={data.invoice_id} onChange={(e) => handleInvoiceChange(e.target.value)} error={!!errors.invoice_id}>
                        <option value="">— اختر فاتورة غير مسدّدة —</option>
                        {invoices.map((i) => (
                          <option key={i.id} value={i.id}>
                            {i.invoice_number} — {i.client_name ?? ''} (متبقٍ {formatMoney(i.remaining)} ريال)
                          </option>
                        ))}
                      </Select>
                    </FormField>

                    {selectedInvoice && (
                      <div className="flex items-center justify-between rounded-xl border border-[#c9a227]/30 bg-gradient-to-br from-[#f6edd2] to-[#fbf6e6] px-4 py-3 text-sm">
                        <span className="text-[#5b6677]">المبلغ المتبقي على الفاتورة</span>
                        <span dir="ltr" className="text-[16px] font-extrabold tabular-nums text-[#16233f]">{formatMoney(selectedInvoice.remaining)} ريال</span>
                      </div>
                    )}

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <FormField label="المبلغ المحصّل (ريال)" required error={errors.amount_collected}
                        helper={selectedInvoice ? `الحد الأقصى ${formatMoney(selectedInvoice.remaining)} ريال` : undefined}>
                        <Input type="number" min="0.01" step="0.01" dir="ltr"
                          max={selectedInvoice ? selectedInvoice.remaining : undefined}
                          value={data.amount_collected}
                          onChange={(e) => setData('amount_collected', e.target.value)}
                          error={!!errors.amount_collected} />
                      </FormField>

                      <FormField label="طريقة السداد" required error={errors.payment_method}>
                        <Select value={data.payment_method} onChange={(e) => setData('payment_method', e.target.value)} error={!!errors.payment_method}>
                          {paymentMethods.options.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
                        </Select>
                      </FormField>

                      <FormField label="تاريخ السداد" required error={errors.paid_at}>
                        <Input type="date" dir="ltr" value={data.paid_at} onChange={(e) => setData('paid_at', e.target.value)} error={!!errors.paid_at} />
                      </FormField>

                      <FormField label="رقم العملية / المرجع" error={errors.reference_number}
                        helper="رقم التحويل البنكي أو مرجع العملية">
                        <Input dir="ltr" value={data.reference_number} onChange={(e) => setData('reference_number', e.target.value)}
                          placeholder="SA20261234567890" error={!!errors.reference_number} />
                      </FormField>
                    </div>

                    <FormField label="ملاحظات" error={errors.notes}>
                      <Textarea value={data.notes} onChange={(e) => setData('notes', e.target.value)} rows={2} />
                    </FormField>
                  </div>
                </FormSection>
              </motion.div>

              <motion.div variants={RISE}>
                <FormActions submitLabel="حفظ السند" submitIcon={<Save className="size-4" />} processing={processing} tone="gold" />
              </motion.div>
            </motion.div>
          </form>
        </PageShell>
      </PageWrapper>
    </AppLayout>
  )
}
