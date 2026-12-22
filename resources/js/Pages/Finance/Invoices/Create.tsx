import { useMemo } from 'react'
import { Head, router, useForm } from '@inertiajs/react'
import { Receipt, Calculator, Plus, Trash2, ListChecks } from 'lucide-react'
import { Combobox } from '@/Components/form/Combobox'
import { searchOptions } from '@/lib/options'
import { motion } from 'framer-motion'
import AppLayout from '@/Layouts/AppLayout'
import { PageWrapper } from '@/Components/shared/PageWrapper'
import { Breadcrumb } from '@/Components/shared/Breadcrumb'
import { FormField, Input, Select, Textarea } from '@/Components/ui/FormField'
import { STACK, RISE, PageShell, PageHead, FormSection, FormActions } from '@/Components/shared/DetailKit'
import { cn } from '@/lib/utils'
import { computeInvoiceTotals, formatMoney, type InvoiceLineItem } from '@/lib/invoices'
import type { PageProps } from '@/types/inertia'

interface ClientOption { id: string; name: string; type: string }
interface InstallmentOption {
  id: string
  installment_number: number
  due_condition: string | null
  total_amount: string
  amount_before_tax: string
  status: string
}
interface ContractOption {
  id: string
  contract_number: string
  client_id: string
  installments: InstallmentOption[]
}

interface Props extends PageProps {
  /** The selected client (from `?client_id=` / `?contract_id=`), or null. */
  client:    ClientOption | null
  /** Active contracts of THAT client only — empty until a client is picked. */
  contracts: ContractOption[]
  prefill:   { contract_id?: string | null; installment_id?: string | null; client_id?: string | null }
}

interface InvoiceFormData {
  client_id:      string
  contract_id:    string
  installment_id: string
  issued_at:      string
  due_at:         string
  items:          InvoiceLineItem[]
  notes:          string
}

const today = () => new Date().toISOString().slice(0, 10)
const inDays = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10)

function lineFromInstallment(inst: InstallmentOption): InvoiceLineItem {
  return {
    description: `أتعاب محاماة — ${inst.due_condition ?? 'دفعة'}`,
    quantity:    '1',
    unit_price:  inst.amount_before_tax,
  }
}

export default function InvoiceCreate({ client, contracts, prefill }: Props) {
  const prefillContract = contracts.find((c) => c.id === prefill.contract_id)
  const prefillInst     = prefillContract?.installments.find((i) => i.id === prefill.installment_id)

  const { data, setData, post, processing, errors } = useForm<InvoiceFormData>({
    client_id:      prefillContract?.client_id ?? client?.id ?? '',
    contract_id:    prefillContract ? prefillContract.id : '',
    installment_id: prefillInst ? prefillInst.id : '',
    issued_at:      today(),
    due_at:         inDays(7),
    items:          prefillInst ? [lineFromInstallment(prefillInst)] : [{ description: '', quantity: '1', unit_price: '' }],
    notes:          '',
  })

  const itemErrors = errors as Record<string, string>
  const selectedContract = contracts.find((c) => c.id === data.contract_id)
  const availableInstallments = selectedContract?.installments ?? []
  const totals = computeInvoiceTotals(data.items)
  const chosenClient = client && client.id === data.client_id ? client : null
  const searchClients = useMemo(() => searchOptions('clients'), [])

  // Picking a client reloads only that client's active contracts.
  function handleClientPick(clientId: string) {
    setData((prev) => ({ ...prev, client_id: clientId, contract_id: '', installment_id: '' }))
    router.reload({ only: ['client', 'contracts'], data: { client_id: clientId } })
  }

  function clearClient() {
    setData((prev) => ({ ...prev, client_id: '', contract_id: '', installment_id: '' }))
  }

  function handleContractChange(contractId: string) {
    const contract = contracts.find((c) => c.id === contractId)
    setData((prev) => ({
      ...prev,
      contract_id:    contractId,
      installment_id: '',
      client_id:      contract?.client_id ?? prev.client_id,
    }))
  }

  function handleInstallmentChange(installmentId: string) {
    const inst = availableInstallments.find((i) => i.id === installmentId)
    setData((prev) => ({
      ...prev,
      installment_id: installmentId,
      items: inst ? [lineFromInstallment(inst)] : prev.items,
    }))
  }

  function updateItem(index: number, field: keyof InvoiceLineItem, value: string) {
    setData('items', data.items.map((it, i) => (i === index ? { ...it, [field]: value } : it)))
  }

  function addItem() {
    setData('items', [...data.items, { description: '', quantity: '1', unit_price: '' }])
  }

  function removeItem(index: number) {
    if (data.items.length > 1) setData('items', data.items.filter((_, i) => i !== index))
  }

  function submit(e: React.FormEvent) {
    e.preventDefault()
    post('/finance/invoices')
  }

  return (
    <AppLayout>
      <Head title="إصدار فاتورة" />
      <PageWrapper>
        <PageShell>
          <Breadcrumb
            items={[
              { label: 'الرئيسية', href: '/dashboard' },
              { label: 'الفواتير', href: '/finance/invoices' },
              { label: 'إصدار فاتورة' },
            ]}
          />

          <PageHead
            icon={<Receipt className="size-6" />}
            title="إصدار فاتورة ضريبية"
            subtitle="حدّد العميل والبنود — تُحسب ضريبة القيمة المضافة 15% تلقائياً"
          />

          <form onSubmit={submit}>
            <motion.div variants={STACK} initial="initial" animate="animate" className="space-y-5">

              {/* Invoice details */}
              <motion.div variants={RISE}>
                <FormSection icon={<Receipt className="size-[18px]" />} title="بيانات الفاتورة" description="العميل والعقد والتواريخ">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <FormField label="العميل" required error={errors.client_id} className="lg:col-span-2">
                      {data.client_id ? (
                        <div className="flex h-10 items-center gap-3 rounded-lg border border-[#e3e8f0] bg-[#fafbfd] px-3">
                          <span data-testid="picked-client" className="min-w-0 flex-1 truncate text-sm font-bold text-[#16233f]">
                            {chosenClient ? `${chosenClient.name}${chosenClient.type === 'company' ? ' (شركة)' : ''}` : 'جارٍ التحميل…'}
                          </span>
                          <button type="button" onClick={clearClient}
                            className="text-[13px] font-semibold text-[#5b6677] transition-colors hover:text-[#1e2f54]">
                            تغيير
                          </button>
                        </div>
                      ) : (
                        <Combobox
                          id="invoice-client"
                          search={searchClients}
                          onPick={handleClientPick}
                          placeholder="ابحث باسم العميل أو رقم الجوال…"
                          invalid={!!errors.client_id}
                        />
                      )}
                    </FormField>

                    <FormField label="عقد الأتعاب" error={errors.contract_id} className="lg:col-span-2"
                      helper={chosenClient ? 'اختياري — لربط الفاتورة بدفعة من عقد ساري' : 'تظهر عقود العميل السارية بعد اختياره'}>
                      <Select value={data.contract_id} onChange={(e) => handleContractChange(e.target.value)} disabled={!chosenClient}>
                        <option value="">— بدون عقد —</option>
                        {contracts.map((c) => (
                          <option key={c.id} value={c.id}>{c.contract_number}</option>
                        ))}
                      </Select>
                    </FormField>

                    {selectedContract && (
                      <FormField label="الدفعة المستحقة" error={itemErrors.installment_id} className="lg:col-span-4"
                        helper="يُعبّأ بند الفاتورة تلقائياً من الدفعة المختارة">
                        <Select value={data.installment_id} onChange={(e) => handleInstallmentChange(e.target.value)} error={!!itemErrors.installment_id}>
                          <option value="">— بدون دفعة محددة —</option>
                          {availableInstallments.map((i) => (
                            <option key={i.id} value={i.id}>
                              الدفعة {i.installment_number} — {formatMoney(i.total_amount)} ريال{i.due_condition ? ` (${i.due_condition})` : ''}
                            </option>
                          ))}
                        </Select>
                      </FormField>
                    )}

                    <FormField label="تاريخ الإصدار" required error={errors.issued_at} className="lg:col-span-2">
                      <Input type="date" dir="ltr" value={data.issued_at} onChange={(e) => setData('issued_at', e.target.value)} error={!!errors.issued_at} />
                    </FormField>

                    <FormField label="تاريخ الاستحقاق" required error={errors.due_at} className="lg:col-span-2">
                      <Input type="date" dir="ltr" value={data.due_at} onChange={(e) => setData('due_at', e.target.value)} error={!!errors.due_at} />
                    </FormField>
                  </div>
                </FormSection>
              </motion.div>

              {/* Line items */}
              <motion.div variants={RISE}>
                <FormSection
                  icon={<ListChecks className="size-[18px]" />}
                  title="بنود الفاتورة"
                  description="أضِف بنود الأتعاب والمصاريف"
                  action={
                    <button type="button" onClick={addItem}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#e3e8f0] bg-white px-3 py-1.5 text-[13px] font-semibold text-[#5b6677] transition-colors hover:border-[#cfd6e2] hover:text-[#1e2f54]">
                      <Plus className="size-3.5" />
                      إضافة بند
                    </button>
                  }
                >
                  <div className="space-y-3">
                    {data.items.map((item, i) => {
                      const lineTotal = (Number(item.quantity) || 0) * (Number(item.unit_price) || 0)
                      return (
                        <div key={i} className="grid grid-cols-12 items-start gap-2.5">
                          <div className="col-span-12 sm:col-span-6">
                            <Input
                              value={item.description}
                              onChange={(e) => updateItem(i, 'description', e.target.value)}
                              placeholder="وصف البند (مثال: أتعاب محاماة — الدفعة الأولى)"
                              error={!!itemErrors[`items.${i}.description`]}
                              aria-label={`وصف البند ${i + 1}`}
                            />
                          </div>
                          <div className="col-span-3 sm:col-span-1">
                            <Input type="number" min="0" step="0.01" dir="ltr" value={item.quantity}
                              onChange={(e) => updateItem(i, 'quantity', e.target.value)} placeholder="الكمية"
                              error={!!itemErrors[`items.${i}.quantity`]} aria-label={`الكمية ${i + 1}`} />
                          </div>
                          <div className="col-span-5 sm:col-span-2">
                            <Input type="number" min="0" step="0.01" dir="ltr" value={item.unit_price}
                              onChange={(e) => updateItem(i, 'unit_price', e.target.value)} placeholder="سعر الوحدة"
                              error={!!itemErrors[`items.${i}.unit_price`]} aria-label={`سعر الوحدة ${i + 1}`} />
                          </div>
                          <div className="col-span-3 flex h-10 items-center justify-end px-2 text-sm font-bold tabular-nums text-[#16233f] sm:col-span-2" dir="ltr">
                            {formatMoney(lineTotal)}
                          </div>
                          <div className="col-span-1 flex h-10 items-center justify-center">
                            <button type="button" onClick={() => removeItem(i)} disabled={data.items.length === 1}
                              className="grid size-8 place-items-center rounded-lg text-[#8a94a6] transition-colors hover:bg-[#fbe7e7] hover:text-[#d24a4a] disabled:cursor-not-allowed disabled:opacity-30"
                              title="حذف البند" aria-label={`حذف البند ${i + 1}`}>
                              <Trash2 className="size-4" />
                            </button>
                          </div>
                        </div>
                      )
                    })}
                  </div>

                  <div className="mt-5 border-t border-[#eef1f6] pt-5">
                    <FormField label="ملاحظات" error={errors.notes}>
                      <Textarea value={data.notes} onChange={(e) => setData('notes', e.target.value)} rows={2}
                        placeholder="ملاحظات تظهر على الفاتورة (اختياري)" />
                    </FormField>
                  </div>
                </FormSection>
              </motion.div>

              {/* Live VAT preview */}
              <motion.div variants={RISE}>
                <FormSection icon={<Calculator className="size-[18px]" />} title="المعاينة الحسابية" description="تُحسب الضريبة والإجمالي تلقائياً" iconClass="bg-[#f6edd2] text-[#b8902a]">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <SummaryTile label="المجموع قبل الضريبة" value={totals.subtotal} />
                    <SummaryTile label="ضريبة القيمة المضافة 15%" value={totals.tax} />
                    <SummaryTile label="الإجمالي المستحق" value={totals.total} highlight />
                  </div>
                </FormSection>
              </motion.div>

              <motion.div variants={RISE}>
                <FormActions submitLabel="حفظ وإصدار الفاتورة" submitIcon={<Receipt className="size-4" />} processing={processing} />
              </motion.div>
            </motion.div>
          </form>
        </PageShell>
      </PageWrapper>
    </AppLayout>
  )
}

function SummaryTile({ label, value, highlight }: { label: string; value: number; highlight?: boolean }) {
  return (
    <div className={cn('rounded-xl border p-4', highlight ? 'border-[#c9a227]/40 bg-gradient-to-br from-[#f6edd2] to-[#fbf6e6]' : 'border-[#e3e8f0] bg-[#fafbfd]')}>
      <p className="mb-1 text-[12px] text-[#8a94a6]">{label}</p>
      <p className={cn('text-[18px] font-extrabold tabular-nums', highlight ? 'text-[#16233f]' : 'text-[#1c2434]')} dir="ltr">
        {formatMoney(value)} <span className="text-xs font-normal text-[#8a94a6]">ريال</span>
      </p>
    </div>
  )
}
