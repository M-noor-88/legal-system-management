import { router } from '@inertiajs/react'
import { motion } from 'framer-motion'
import { AlertCircle, Building2, CalendarClock, FileCheck, Info, Paperclip, RefreshCw } from 'lucide-react'
import {
  FormSection, FormActions, T, STACK, RISE, CARD_QUIET,
} from '@/Components/shared/DetailKit'
import { FormField, Input, Select, Textarea } from '@/Components/ui/FormField'
import { contractStage, isDerivedStage, fileSize } from '@/lib/advisory'
import { fmtCalendar } from '@/lib/dates'
import { useLookup } from '@/lib/lookups'
import { cn } from '@/lib/utils'

export interface ClientOption { id: string; name: string; company_name: string | null; type: string }
export interface StaffOption { id: string; name: string }
export interface StageOption { value: string; name: string }

export interface AdvisoryContractFormData {
  client_id:     string
  title:         string
  type:          string
  counterparty:  string
  stage:         string
  start_date:    string
  end_date:      string
  renewal_date:  string
  reminder_days: string
  notes:         string
  file:          File | null
  create_renewal_obligation: boolean
  renewal_responsible_id:    string
}

/** Keys that map to a field. Anything else in `errors` is a root-level message. */
const FIELD_KEYS: ReadonlySet<string> = new Set<string>([
  'client_id', 'title', 'type', 'counterparty', 'stage', 'start_date', 'end_date',
  'renewal_date', 'reminder_days', 'notes', 'file',
  'create_renewal_obligation', 'renewal_responsible_id',
])

const ACCEPT = '.pdf,.docx,.xlsx,.jpg,.jpeg,.png'

interface Props {
  data: AdvisoryContractFormData
  errors: Partial<Record<keyof AdvisoryContractFormData, string>> & { [key: string]: string | undefined }
  processing: boolean
  clients: ClientOption[]
  users: StaffOption[]
  /** Only the three stages a human may assert — see the note below. */
  stageOptions: StageOption[]
  maxKb: number
  /** The stage stored on the record, which may be one the select cannot offer. */
  currentStage?: string
  /** Editing: the company is fixed for life, so the select is shown but locked. */
  lockClient?: boolean
  /** True when this contract already has a live renewal obligation. */
  hasRenewalObligation?: boolean
  existingFile?: { name: string | null; size: number | null } | null
  onChange: <K extends keyof AdvisoryContractFormData>(key: K, value: AdvisoryContractFormData[K]) => void
  onSubmit: (e: React.FormEvent) => void
  submitLabel: string
  submitIcon?: React.ReactNode
  dirty?: boolean
}

/**
 * Registering or editing a client company's contract (D-08).
 *
 * Two things here are worth reading before changing anything.
 *
 * ⭐ The stage select offers only manual stages. `under_review`, `reviewed`
 * and `expired` are computed — the first two from the review requests linked to
 * this contract, the third by the nightly sweep — so offering them would let an
 * operator assert something the system overwrites minutes later. When the record
 * currently sits on one of them, the select's first entry IS that stage («بلا
 * تغيير»), it is what gets submitted unless somebody picks a move the server
 * allows from there (`stageOptions`), and with no such move — `under_review` —
 * the stage is shown read-only. Never substitute «مسوّدة»: that erased the
 * derived stage on every unrelated edit.
 *
 * ⭐ The renewal obligation is a SUGGESTION, pre-ticked and fully described. It
 * appears only once a renewal date is entered, and it names what it will create
 * and who will own it. An operator who does not want it unticks it; nobody
 * discovers a row they did not ask for.
 */
export function AdvisoryContractForm({
  data, errors, processing, clients, users, stageOptions, maxKb,
  currentStage, lockClient, hasRenewalObligation, existingFile,
  onChange, onSubmit, submitLabel, submitIcon, dirty,
}: Props) {
  const type = useLookup('advisory_contract_type')

  const rootErrors = Object.entries(errors).filter(([key, msg]) => msg && !FIELD_KEYS.has(key))
  const derived    = isDerivedStage(currentStage)
  const derivedLabel = derived ? contractStage(currentStage).label : ''
  // On a computed stage with no allowed move there is nothing to choose.
  const stageReadOnly = derived && stageOptions.length === 0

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
              <div className="font-bold">تعذّر حفظ العقد</div>
              <ul className="mt-1 space-y-0.5">
                {rootErrors.map(([key, msg]) => <li key={key}>{msg}</li>)}
              </ul>
            </div>
          </div>
        )}

        <motion.div variants={RISE}>
          <FormSection
            icon={<FileCheck className="size-[18px]" />}
            title="بيانات العقد"
            description="العقد وثيقة تخصّ الشركة العميلة — لا عقد أتعاب المكتب."
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <FormField
                label="الشركة"
                required
                error={errors.client_id}
                helper={lockClient ? 'لا يُنقل العقد إلى شركة أخرى — سجّل عقداً جديداً لها.' : undefined}
                htmlFor="contract-client"
                describedById="contract-client-msg"
                className="lg:col-span-2"
              >
                <Select
                  id="contract-client"
                  value={data.client_id}
                  disabled={lockClient}
                  onChange={(e) => onChange('client_id', e.target.value)}
                  error={!!errors.client_id}
                  aria-invalid={!!errors.client_id}
                  aria-describedby="contract-client-msg"
                >
                  <option value="">— اختر الشركة —</option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>{c.company_name || c.name}</option>
                  ))}
                </Select>
              </FormField>

              <FormField
                label="عنوان العقد"
                required
                error={errors.title}
                htmlFor="contract-title"
                describedById="contract-title-msg"
                className="lg:col-span-2"
              >
                <Input
                  id="contract-title"
                  value={data.title}
                  onChange={(e) => onChange('title', e.target.value)}
                  placeholder="مثال: عقد توريد أجهزة مكتبية"
                  maxLength={300}
                  error={!!errors.title}
                  aria-invalid={!!errors.title}
                  aria-describedby="contract-title-msg"
                />
              </FormField>

              <FormField
                label="نوع العقد"
                required
                error={errors.type}
                htmlFor="contract-type"
                describedById="contract-type-msg"
              >
                <Select
                  id="contract-type"
                  value={data.type}
                  onChange={(e) => onChange('type', e.target.value)}
                  error={!!errors.type}
                  aria-invalid={!!errors.type}
                  aria-describedby="contract-type-msg"
                >
                  <option value="">— اختر النوع —</option>
                  {type.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </Select>
              </FormField>

              <FormField
                label="الطرف الآخر"
                error={errors.counterparty}
                helper="الجهة التي تعاقدت معها الشركة."
                htmlFor="contract-counterparty"
                describedById="contract-counterparty-msg"
              >
                <Input
                  id="contract-counterparty"
                  value={data.counterparty}
                  onChange={(e) => onChange('counterparty', e.target.value)}
                  placeholder="مثال: مؤسسة الرياض للتجارة"
                  maxLength={200}
                  error={!!errors.counterparty}
                  aria-describedby="contract-counterparty-msg"
                />
              </FormField>

              <FormField
                label="المرحلة"
                required
                error={errors.stage}
                htmlFor="contract-stage"
                describedById="contract-stage-msg"
                helper={derived ? 'مرحلة يحسبها النظام — تبقى كما هي ما لم تختر غيرها.' : 'ثلاث مراحل يقرّرها المكتب — والباقي يحسبه النظام.'}
              >
                {stageReadOnly ? (
                  <Input
                    id="contract-stage"
                    value={derivedLabel}
                    readOnly
                    aria-readonly="true"
                    aria-describedby="contract-stage-msg"
                  />
                ) : (
                  <Select
                    id="contract-stage"
                    value={data.stage}
                    onChange={(e) => onChange('stage', e.target.value)}
                    error={!!errors.stage}
                    aria-invalid={!!errors.stage}
                    aria-describedby="contract-stage-msg"
                  >
                    {derived && currentStage && (
                      <option value={currentStage}>{derivedLabel} — بلا تغيير</option>
                    )}
                    {stageOptions.map((s) => <option key={s.value} value={s.value}>{s.name}</option>)}
                  </Select>
                )}
              </FormField>
            </div>

            {derived && (
              <div className={cn('mt-4 flex items-start gap-2.5 rounded-lg px-[15px] py-[13px] text-[13px] ring-1 ring-inset ring-black/[0.04]', T.info)}>
                <Info className="mt-px size-[18px] shrink-0" />
                <div className="leading-relaxed">
                  هذا العقد الآن في مرحلة <strong className="font-bold">«{derivedLabel}»</strong>، وهي مرحلة
                  يحسبها النظام من طلبات المراجعة المرتبطة أو من تاريخ الانتهاء. حفظ التعديلات يُبقيها كما هي
                  {stageReadOnly
                    ? ' — ولا تُغيَّر يدوياً ما دامت المراجعة جارية؛ تتغيّر وحدها حين يُنجَز الطلب المرتبط أو يُلغى.'
                    : ' ما لم تختر من القائمة مرحلة أخرى متاحة منها.'}
                </div>
              </div>
            )}
          </FormSection>
        </motion.div>

        <motion.div variants={RISE}>
          <FormSection
            icon={<CalendarClock className="size-[18px]" />}
            title="المواعيد والتنبيهات"
            description="تنبيه الانتهاء وتنبيه التجديد مستقلان — يصل كلٌّ منهما في موعده."
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <FormField label="تاريخ البدء" error={errors.start_date} htmlFor="contract-start" describedById="contract-start-msg">
                <Input
                  id="contract-start"
                  type="date"
                  dir="ltr"
                  value={data.start_date}
                  onChange={(e) => onChange('start_date', e.target.value)}
                  error={!!errors.start_date}
                  aria-describedby="contract-start-msg"
                />
              </FormField>

              <FormField label="تاريخ الانتهاء" error={errors.end_date} htmlFor="contract-end" describedById="contract-end-msg">
                <Input
                  id="contract-end"
                  type="date"
                  dir="ltr"
                  value={data.end_date}
                  onChange={(e) => onChange('end_date', e.target.value)}
                  error={!!errors.end_date}
                  aria-describedby="contract-end-msg"
                />
              </FormField>

              <FormField
                label="موعد التجديد"
                error={errors.renewal_date}
                helper="متى يجب بدء التفاوض على التجديد."
                htmlFor="contract-renewal"
                describedById="contract-renewal-msg"
              >
                <Input
                  id="contract-renewal"
                  type="date"
                  dir="ltr"
                  value={data.renewal_date}
                  onChange={(e) => onChange('renewal_date', e.target.value)}
                  error={!!errors.renewal_date}
                  aria-describedby="contract-renewal-msg"
                />
              </FormField>

              <FormField
                label="مهلة التنبيه (أيام)"
                required
                error={errors.reminder_days}
                helper="حتى 180 يوماً — التجديد يحتاج تفاوضاً."
                htmlFor="contract-reminder"
                describedById="contract-reminder-msg"
              >
                <Input
                  id="contract-reminder"
                  type="number"
                  dir="ltr"
                  min={0}
                  max={180}
                  value={data.reminder_days}
                  onChange={(e) => onChange('reminder_days', e.target.value)}
                  error={!!errors.reminder_days}
                  aria-describedby="contract-reminder-msg"
                />
              </FormField>
            </div>

            {/* The suggestion — visible only once there is a date to hang it on,
                and stating exactly what it will create. */}
            {data.renewal_date && !hasRenewalObligation && (
              <div className={cn(CARD_QUIET, 'mt-4 p-4')}>
                <label className="flex cursor-pointer items-start gap-3">
                  <input
                    type="checkbox"
                    checked={data.create_renewal_obligation}
                    onChange={(e) => onChange('create_renewal_obligation', e.target.checked)}
                    className="mt-0.5 size-4 shrink-0 rounded border-[#cfd7e3] text-[#1e2f54] focus:ring-[#1e2f54]/25"
                  />
                  <span className="min-w-0">
                    <span className="flex items-center gap-1.5 text-[13.5px] font-bold text-[#1e2f54]">
                      <RefreshCw className="size-3.5" />
                      أنشئ التزام تجديد لهذا العقد
                    </span>
                    <span className="mt-1 block text-[12.5px] leading-relaxed text-[#5b6677]">
                      سيُسجَّل التزام «تجديد عقد» يستحق في{' '}
                      <strong dir="ltr" className="font-bold tabular-nums">{fmtCalendar(data.renewal_date)}</strong>، ويصل تذكيره
                      قبل {data.reminder_days || 30} يوماً.
                    </span>
                  </span>
                </label>

                {data.create_renewal_obligation && (
                  <div className="mt-3 max-w-xs">
                    <FormField label="المسؤول عن التجديد" error={errors.renewal_responsible_id} htmlFor="contract-renewal-owner">
                      <Select
                        id="contract-renewal-owner"
                        value={data.renewal_responsible_id}
                        onChange={(e) => onChange('renewal_responsible_id', e.target.value)}
                        error={!!errors.renewal_responsible_id}
                      >
                        <option value="">— بلا مسؤول محدَّد —</option>
                        {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                      </Select>
                    </FormField>
                  </div>
                )}
              </div>
            )}

            {hasRenewalObligation && (
              <p className="mt-4 text-[12.5px] text-[#8a94a6]">
                يوجد التزام تجديد مسجَّل لهذا العقد بالفعل — لن يُنشأ التزام ثانٍ.
              </p>
            )}
          </FormSection>
        </motion.div>

        <motion.div variants={RISE}>
          <FormSection
            icon={<Paperclip className="size-[18px]" />}
            title="نسخة العقد وملاحظاته"
            description="النسخة المرفوعة هنا تراها الشركة في بوابتها."
          >
            <div className="space-y-4">
              <div className="space-y-2">
                <span className="block text-[13px] font-semibold text-[#1e2f54]">نسخة العقد — تراها الشركة</span>
                <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-dashed border-[#cfd7e3] bg-[#fafbfd] px-4 py-3 transition-colors hover:border-[#c9a227] hover:bg-[#fffdf6]">
                  <Paperclip className="size-4 shrink-0 text-[#8a94a6]" />
                  <span className="flex-1 truncate text-[13px] text-[#5b6677]">
                    {data.file
                      ? `${data.file.name} (${fileSize(data.file.size)})`
                      : existingFile
                        ? `النسخة الحالية: ${existingFile.name} — اختر ملفاً لاستبدالها`
                        : `ارفع نسخة العقد — حتى ${Math.round(maxKb / 1024)}MB`}
                  </span>
                  <input
                    type="file"
                    accept={ACCEPT}
                    aria-label="نسخة العقد"
                    onChange={(e) => onChange('file', e.target.files?.[0] ?? null)}
                    className="hidden"
                  />
                </label>
                {errors.file && <p className="text-[12px] text-[#d24a4a]">{errors.file}</p>}
              </div>

              <FormField label="ملاحظات" error={errors.notes} htmlFor="contract-notes" describedById="contract-notes-msg">
                <Textarea
                  id="contract-notes"
                  rows={4}
                  value={data.notes}
                  onChange={(e) => onChange('notes', e.target.value)}
                  placeholder="أي تفاصيل تخصّ العقد أو بنوده…"
                  error={!!errors.notes}
                  aria-describedby="contract-notes-msg"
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
            onCancel={() => router.visit('/advisory/contracts')}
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
