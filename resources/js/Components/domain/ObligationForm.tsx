import { router } from '@inertiajs/react'
import { motion } from 'framer-motion'
import { AlertCircle, CalendarClock, RefreshCw, UserCog } from 'lucide-react'
import { FormSection, FormActions, T, STACK, RISE } from '@/Components/shared/DetailKit'
import { FormField, Input, Select, Textarea } from '@/Components/ui/FormField'
import { useLookup } from '@/lib/lookups'
import { fmtCalendar } from '@/lib/dates'
import { cn } from '@/lib/utils'

export interface ClientOption { id: string; name: string; company_name: string | null; type: string }
export interface StaffOption { id: string; name: string }
export interface ContractOption { id: string; contract_number: string; title: string }
export interface RecurrenceOption { value: string; name: string }

export interface ObligationFormData {
  client_id:            string
  advisory_contract_id: string
  responsible_user_id:  string
  title:                string
  type:                 string
  due_date:             string
  reminder_days:        string
  recurrence:           string
  recurrence_until:     string
  notes:                string
}

const FIELD_KEYS: ReadonlySet<string> = new Set<string>([
  'client_id', 'advisory_contract_id', 'responsible_user_id', 'title', 'type',
  'due_date', 'reminder_days', 'recurrence', 'recurrence_until', 'notes',
])

interface Props {
  data: ObligationFormData
  errors: Partial<Record<keyof ObligationFormData, string>> & { [key: string]: string | undefined }
  processing: boolean
  clients: ClientOption[]
  users: StaffOption[]
  contracts: ContractOption[]
  recurrences: RecurrenceOption[]
  onChange: <K extends keyof ObligationFormData>(key: K, value: ObligationFormData[K]) => void
  onSubmit: (e: React.FormEvent) => void
  submitLabel: string
  submitIcon?: React.ReactNode
  dirty?: boolean
}

/**
 * Registering or editing a company obligation (D-13).
 *
 * The recurrence block explains itself rather than assuming: closing a recurring
 * obligation silently creates next year's row, which is the single most
 * surprising behaviour in the module if you meet it without warning. The note
 * under the field says what will happen, and says that the next date is measured
 * from THIS due date rather than from the day it gets closed.
 */
export function ObligationForm({
  data, errors, processing, clients, users, contracts, recurrences,
  onChange, onSubmit, submitLabel, submitIcon, dirty,
}: Props) {
  const type = useLookup('obligation_type')

  const rootErrors = Object.entries(errors).filter(([key, msg]) => msg && !FIELD_KEYS.has(key))
  const repeats    = data.recurrence !== 'none' && data.recurrence !== ''

  function pickClient(clientId: string) {
    onChange('client_id', clientId)
    // The contract list belongs to one company — switching company invalidates it.
    onChange('advisory_contract_id', '')
    if (clientId) router.reload({ only: ['contracts'], data: { client_id: clientId } })
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      <motion.div variants={STACK} initial="initial" animate="animate" className="space-y-5">
        {rootErrors.length > 0 && (
          <div
            className={cn('flex items-start gap-2.5 rounded-lg px-[15px] py-[13px] text-[13.5px] ring-1 ring-inset ring-black/[0.04]', T.danger)}
            role="alert"
          >
            <AlertCircle className="mt-px size-[18px] shrink-0" />
            <div className="leading-relaxed">
              <div className="font-bold">تعذّر حفظ الالتزام</div>
              <ul className="mt-1 space-y-0.5">
                {rootErrors.map(([key, msg]) => <li key={key}>{msg}</li>)}
              </ul>
            </div>
          </div>
        )}

        <motion.div variants={RISE}>
          <FormSection
            icon={<CalendarClock className="size-[18px]" />}
            title="الالتزام"
            description="موعد نظامي على الشركة — تجديد رخصة، رد على جهة، اجتماع دوري."
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <FormField
                label="الشركة"
                required
                error={errors.client_id}
                htmlFor="obligation-client"
                describedById="obligation-client-msg"
                className="lg:col-span-2"
              >
                <Select
                  id="obligation-client"
                  value={data.client_id}
                  onChange={(e) => pickClient(e.target.value)}
                  error={!!errors.client_id}
                  aria-invalid={!!errors.client_id}
                  aria-describedby="obligation-client-msg"
                >
                  <option value="">— اختر الشركة —</option>
                  {clients.map((c) => <option key={c.id} value={c.id}>{c.company_name || c.name}</option>)}
                </Select>
              </FormField>

              <FormField
                label="عنوان الالتزام"
                required
                error={errors.title}
                htmlFor="obligation-title"
                describedById="obligation-title-msg"
                className="lg:col-span-2"
              >
                <Input
                  id="obligation-title"
                  value={data.title}
                  onChange={(e) => onChange('title', e.target.value)}
                  placeholder="مثال: تجديد رخصة البلدية"
                  maxLength={300}
                  error={!!errors.title}
                  aria-invalid={!!errors.title}
                  aria-describedby="obligation-title-msg"
                />
              </FormField>

              <FormField label="النوع" required error={errors.type} htmlFor="obligation-type" describedById="obligation-type-msg">
                <Select
                  id="obligation-type"
                  value={data.type}
                  onChange={(e) => onChange('type', e.target.value)}
                  error={!!errors.type}
                  aria-invalid={!!errors.type}
                  aria-describedby="obligation-type-msg"
                >
                  <option value="">— اختر النوع —</option>
                  {type.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </Select>
              </FormField>

              <FormField
                label="العقد المرتبط"
                error={errors.advisory_contract_id}
                helper={data.client_id ? 'اختياري — عند ارتباط الالتزام بعقد بعينه.' : 'اختر الشركة أولاً.'}
                htmlFor="obligation-contract"
                describedById="obligation-contract-msg"
              >
                <Select
                  id="obligation-contract"
                  value={data.advisory_contract_id}
                  onChange={(e) => onChange('advisory_contract_id', e.target.value)}
                  disabled={!data.client_id || contracts.length === 0}
                  error={!!errors.advisory_contract_id}
                  aria-describedby="obligation-contract-msg"
                >
                  <option value="">— بلا عقد —</option>
                  {contracts.map((c) => (
                    <option key={c.id} value={c.id}>{c.contract_number} — {c.title}</option>
                  ))}
                </Select>
              </FormField>

              <FormField
                label="المسؤول"
                error={errors.responsible_user_id}
                helper="التزام بلا مسؤول لا يظهر في قائمة أحد."
                htmlFor="obligation-owner"
                describedById="obligation-owner-msg"
              >
                <Select
                  id="obligation-owner"
                  value={data.responsible_user_id}
                  onChange={(e) => onChange('responsible_user_id', e.target.value)}
                  error={!!errors.responsible_user_id}
                  aria-describedby="obligation-owner-msg"
                >
                  <option value="">— بلا مسؤول —</option>
                  {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                </Select>
              </FormField>
            </div>

            {!data.responsible_user_id && (
              <p className="mt-3 inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#b8902a]">
                <UserCog className="size-3.5" />
                بلا مسؤول: سيصل التذكير إلى كل من يملك إدارة الالتزامات بدلاً من شخص بعينه.
              </p>
            )}
          </FormSection>
        </motion.div>

        <motion.div variants={RISE}>
          <FormSection
            icon={<RefreshCw className="size-[18px]" />}
            title="الاستحقاق والتكرار"
            description="أغلب الالتزامات تعود كل سنة — والنظام يفتح الدورة التالية بمجرد إغلاق الحالية."
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <FormField label="تاريخ الاستحقاق" required error={errors.due_date} htmlFor="obligation-due" describedById="obligation-due-msg">
                <Input
                  id="obligation-due"
                  type="date"
                  dir="ltr"
                  value={data.due_date}
                  onChange={(e) => onChange('due_date', e.target.value)}
                  error={!!errors.due_date}
                  aria-invalid={!!errors.due_date}
                  aria-describedby="obligation-due-msg"
                />
              </FormField>

              <FormField
                label="مهلة التنبيه (أيام)"
                required
                error={errors.reminder_days}
                htmlFor="obligation-reminder"
                describedById="obligation-reminder-msg"
              >
                <Input
                  id="obligation-reminder"
                  type="number"
                  dir="ltr"
                  min={0}
                  max={90}
                  value={data.reminder_days}
                  onChange={(e) => onChange('reminder_days', e.target.value)}
                  error={!!errors.reminder_days}
                  aria-describedby="obligation-reminder-msg"
                />
              </FormField>

              <FormField label="التكرار" required error={errors.recurrence} htmlFor="obligation-recurrence" describedById="obligation-recurrence-msg">
                <Select
                  id="obligation-recurrence"
                  value={data.recurrence}
                  onChange={(e) => onChange('recurrence', e.target.value)}
                  error={!!errors.recurrence}
                  aria-describedby="obligation-recurrence-msg"
                >
                  {recurrences.map((r) => <option key={r.value} value={r.value}>{r.name}</option>)}
                </Select>
              </FormField>

              {repeats && (
                <FormField
                  label="يتكرر حتى"
                  error={errors.recurrence_until}
                  helper="اتركه فارغاً ليتكرر بلا نهاية."
                  htmlFor="obligation-until"
                  describedById="obligation-until-msg"
                >
                  <Input
                    id="obligation-until"
                    type="date"
                    dir="ltr"
                    value={data.recurrence_until}
                    onChange={(e) => onChange('recurrence_until', e.target.value)}
                    error={!!errors.recurrence_until}
                    aria-describedby="obligation-until-msg"
                  />
                </FormField>
              )}
            </div>

            {repeats && data.due_date && (
              <p className="mt-3 text-[12.5px] leading-relaxed text-[#5b6677]">
                عند إغلاق هذا الالتزام سيُنشئ النظام دورته التالية تلقائياً، محسوبة من تاريخ الاستحقاق{' '}
                <strong dir="ltr" className="font-bold tabular-nums">{fmtCalendar(data.due_date)}</strong>{' '}
                لا من تاريخ الإغلاق — فلا يزحف الموعد سنة بعد سنة.
              </p>
            )}

            <div className="mt-4">
              <FormField label="ملاحظات" error={errors.notes} htmlFor="obligation-notes" describedById="obligation-notes-msg">
                <Textarea
                  id="obligation-notes"
                  rows={3}
                  value={data.notes}
                  onChange={(e) => onChange('notes', e.target.value)}
                  placeholder="تفاصيل داخلية للمكتب — لا تظهر للشركة في بوابتها…"
                  error={!!errors.notes}
                  aria-describedby="obligation-notes-msg"
                />
              </FormField>
            </div>
          </FormSection>
        </motion.div>

        <motion.div variants={RISE} className="flex flex-wrap items-center gap-3">
          <FormActions
            submitLabel={submitLabel}
            submitIcon={submitIcon}
            processing={processing}
            onCancel={() => router.visit('/advisory/obligations')}
          />
          {dirty && !processing && (
            <span className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#b8902a]">
              <span className="size-1.5 rounded-full bg-[#c9a227]" />
              توجد تعديلات غير محفوظة
            </span>
          )}
        </motion.div>
      </motion.div>
    </form>
  )
}
