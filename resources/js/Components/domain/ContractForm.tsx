import { useMemo, useRef } from 'react'
import { FileCheck, Calculator, ScrollText, X } from 'lucide-react'
import { motion } from 'framer-motion'
import { FormField, Input, Select, Textarea } from '@/Components/ui/FormField'
import { Combobox, type ComboOption } from '@/Components/form/Combobox'
import { STACK, RISE, FormSection, FormActions } from '@/Components/shared/DetailKit'
import { cn } from '@/lib/utils'
import { computeSchedule, formatMoney } from '@/lib/contracts'
import { useLookup } from '@/lib/lookups'
import { searchOptions } from '@/lib/options'

export interface ClientOption { id: string; name: string; type?: string }
export interface CaseOption { id: string; case_number: string; subject: string; client_id: string }

export interface ContractFormData {
  client_id:          string
  case_id:            string
  type:               string
  amount:             string
  tax_inclusive:      boolean
  installments_count: number
  terms:              string
}

interface ContractFormProps {
  data:          ContractFormData
  errors:        Partial<Record<keyof ContractFormData, string>>
  processing:    boolean
  /** The chosen client (null until picked). */
  client:        ClientOption | null
  /** The chosen client's open cases only — the server ships nothing else. */
  cases:         CaseOption[]
  onChange:      <K extends keyof ContractFormData>(key: K, value: ContractFormData[K]) => void
  /** Create only: a client was picked from the server search (null = cleared). */
  onClientPick?: (client: ClientOption | null) => void
  onSubmit:      (e: React.FormEvent) => void
  submitLabel:   string
  lockClient?:   boolean
}

export function ContractForm({
  data, errors, processing, client, cases,
  onChange, onClientPick, onSubmit, submitLabel, lockClient = false,
}: ContractFormProps) {
  const contractTypes = useLookup('contract_type')
  const schedule = computeSchedule(Number(data.amount) || 0, data.tax_inclusive, Number(data.installments_count) || 1)

  // The Combobox reports only the picked value; remember each searched row's label.
  const seen = useRef(new Map<string, ComboOption>())
  const searchClients = useMemo(() => {
    const base = searchOptions('clients')
    return async (query: string, signal: AbortSignal) => {
      const rows = await base(query, signal)
      rows.forEach((r) => seen.current.set(r.value, r))
      return rows
    }
  }, [])

  function pickClient(id: string) {
    const row = seen.current.get(id)
    onClientPick?.({ id, name: row?.label ?? '' })
  }

  return (
    <form onSubmit={onSubmit}>
      <motion.div variants={STACK} initial="initial" animate="animate" className="space-y-5">

        {/* ── Contract details ─────────────────────────────────────────────── */}
        <motion.div variants={RISE}>
          <FormSection icon={<ScrollText className="size-[18px]" />} title="بيانات العقد" description="العميل وقيمة الأتعاب وعدد الدفعات">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <FormField label="العميل" required error={errors.client_id} className="lg:col-span-2">
                {client ? (
                  <div className="flex h-10 items-center justify-between gap-2 rounded-lg border border-[#e3e8f0] bg-[#fafbfd] px-3 text-sm text-[#1c2434]">
                    <span className="truncate font-semibold">
                      {client.name}{client.type === 'company' ? ' (شركة)' : ''}
                    </span>
                    {!lockClient && onClientPick && (
                      <button
                        type="button"
                        onClick={() => onClientPick(null)}
                        className="inline-flex items-center gap-1 rounded text-[12.5px] text-[#8a94a6] transition-colors hover:text-[#d24a4a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9a227]/40"
                      >
                        <X className="size-3.5" />
                        تغيير
                      </button>
                    )}
                  </div>
                ) : (
                  <Combobox
                    id="client_id"
                    search={searchClients}
                    onPick={pickClient}
                    placeholder="ابحث باسم العميل أو رقم الجوال أو السجل…"
                    invalid={!!errors.client_id}
                  />
                )}
              </FormField>

              <FormField label="القضية المرتبطة" error={errors.case_id} className="lg:col-span-2"
                helper={client ? 'اختياري — يربط العقد بقضية مفتوحة لهذا العميل' : 'اختر العميل أولاً لعرض قضاياه'}>
                <Select value={data.case_id} onChange={(e) => onChange('case_id', e.target.value)} disabled={!client}>
                  <option value="">— بدون قضية —</option>
                  {cases.map((c) => (
                    <option key={c.id} value={c.id}>{c.case_number} — {c.subject}</option>
                  ))}
                </Select>
              </FormField>

              <FormField label="نوع الأتعاب" required error={errors.type}>
                <Select
                  value={data.type}
                  onChange={(e) => onChange('type', e.target.value)}
                  error={!!errors.type}
                >
                  {contractTypes.options.map((t) => (
                    <option key={t.value} value={t.value}>{t.label}</option>
                  ))}
                </Select>
              </FormField>

              <FormField label="قيمة الأتعاب (ريال)" required error={errors.amount}>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={data.amount}
                  onChange={(e) => onChange('amount', e.target.value)}
                  placeholder="75000"
                  dir="ltr"
                  error={!!errors.amount}
                />
              </FormField>

              <FormField label="عدد الدفعات" required error={errors.installments_count}>
                <Select
                  value={String(data.installments_count)}
                  onChange={(e) => onChange('installments_count', Number(e.target.value))}
                  error={!!errors.installments_count}
                >
                  {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => (
                    <option key={n} value={n}>{n === 1 ? 'دفعة واحدة' : `${n} دفعات`}</option>
                  ))}
                </Select>
              </FormField>

              <FormField label="شمول الضريبة" error={errors.tax_inclusive}
                helper={data.tax_inclusive ? 'القيمة تشمل ضريبة 15%' : 'تُضاف ضريبة 15% فوق القيمة'}>
                <button
                  type="button"
                  role="switch"
                  aria-checked={data.tax_inclusive}
                  onClick={() => onChange('tax_inclusive', !data.tax_inclusive)}
                  dir="ltr"
                  className={cn(
                    'relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors',
                    data.tax_inclusive ? 'bg-[#1e2f54]' : 'bg-slate-300',
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      'block h-5 w-5 rounded-full bg-white shadow-md transition-transform',
                      data.tax_inclusive ? 'translate-x-5' : 'translate-x-0',
                    )}
                  />
                </button>
              </FormField>

              <FormField label="الشروط والبنود" error={errors.terms} className="lg:col-span-4"
                helper="مثال: الدفعة الأولى عند التوقيع، الثانية بعد أول جلسة، الثالثة عند صدور الحكم">
                <Textarea
                  value={data.terms}
                  onChange={(e) => onChange('terms', e.target.value)}
                  placeholder="اكتب شروط الأتعاب ومواعيد استحقاق الدفعات..."
                  rows={3}
                />
              </FormField>
            </div>
          </FormSection>
        </motion.div>

        {/* ── Live VAT + installment preview ───────────────────────────────── */}
        <motion.div variants={RISE}>
          <FormSection icon={<Calculator className="size-[18px]" />} title="المعاينة الحسابية وجدول الدفعات" description="تُحسب الضريبة والدفعات تلقائياً بنفس منطق الخادم" iconClass="bg-[#f6edd2] text-[#b8902a]">
            <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <SummaryTile label="الأتعاب قبل الضريبة" value={schedule.netTotal} />
              <SummaryTile label="ضريبة القيمة المضافة 15%" value={schedule.taxTotal} />
              <SummaryTile label="الإجمالي الكلي" value={schedule.grandTotal} highlight />
            </div>

            <div className="overflow-x-auto rounded-xl border border-[#e3e8f0]">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#e3e8f0] bg-[#fafbfd] text-[12px] uppercase text-[#8a94a6]">
                    <th className="px-4 py-2.5 text-right font-semibold">الدفعة</th>
                    <th className="px-4 py-2.5 text-right font-semibold">قبل الضريبة</th>
                    <th className="px-4 py-2.5 text-right font-semibold">الضريبة</th>
                    <th className="px-4 py-2.5 text-right font-semibold">الإجمالي</th>
                  </tr>
                </thead>
                <tbody>
                  {schedule.rows.map((row) => (
                    <tr key={row.number} className="border-b border-[#eef1f6] last:border-0 transition-colors hover:bg-[#fafbfd]">
                      <td className="px-4 py-2.5 text-[#1c2434]">الدفعة {row.number}</td>
                      <td className="px-4 py-2.5 tabular-nums text-[#5b6677]" dir="ltr">{formatMoney(row.net)}</td>
                      <td className="px-4 py-2.5 tabular-nums text-[#8a94a6]" dir="ltr">{formatMoney(row.tax)}</td>
                      <td className="px-4 py-2.5 font-semibold tabular-nums text-[#16233f]" dir="ltr">{formatMoney(row.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </FormSection>
        </motion.div>

        <motion.div variants={RISE}>
          <FormActions submitLabel={submitLabel} submitIcon={<FileCheck className="size-4" />} processing={processing} />
        </motion.div>
      </motion.div>
    </form>
  )
}

function SummaryTile({ label, value, highlight }: { label: string; value: number; highlight?: boolean }) {
  return (
    <div className={cn(
      'rounded-xl border p-4',
      highlight ? 'border-[#c9a227]/40 bg-gradient-to-br from-[#f6edd2] to-[#fbf6e6]' : 'border-[#e3e8f0] bg-[#fafbfd]',
    )}>
      <p className="mb-1 text-[12px] text-[#8a94a6]">{label}</p>
      <p className={cn('text-[18px] font-extrabold tabular-nums', highlight ? 'text-[#16233f]' : 'text-[#1c2434]')} dir="ltr">
        {formatMoney(value)} <span className="text-xs font-normal text-[#8a94a6]">ريال</span>
      </p>
    </div>
  )
}
