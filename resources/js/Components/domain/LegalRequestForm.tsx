import { router } from '@inertiajs/react'
import { motion } from 'framer-motion'
import { AlertCircle, Building2, CalendarClock, FileText, UserCheck } from 'lucide-react'
import { FormField, Input, Select, Textarea } from '@/Components/ui/FormField'
import { STACK, RISE, FormSection, FormActions, T } from '@/Components/shared/DetailKit'
import { useLookup } from '@/lib/lookups'
import { CONTRACT_REVIEW_TYPE } from '@/lib/advisory'
import { daysUntil, fmtCalendar } from '@/lib/dates'
import { cn } from '@/lib/utils'
import type { ClientContact } from '@/types/models'

export interface ClientOption {
  id: string
  name: string
  company_name: string | null
  type: string
}

/** Only a company has representatives — an individual IS the requester (D-11). */
const COMPANY = 'company'

export interface ContractOption { id: string; contract_number: string; title: string }

export interface LegalRequestFormData {
  client_id:                string
  contact_id:               string
  type:                     string
  priority:                 string
  subject:                  string
  description:              string
  requesting_department:    string
  due_date:                 string
  expected_days:            string
  requires_client_approval: boolean
  assigned_to:              string
  /** D-08 — either an existing contract, or a description of a new one. */
  advisory_contract_id:     string
  contract_title:           string
  contract_counterparty:    string
}

const FIELD_KEYS: ReadonlySet<string> = new Set<string>([
  'client_id', 'contact_id', 'type', 'priority', 'subject', 'description',
  'requesting_department', 'due_date', 'expected_days', 'requires_client_approval', 'assigned_to',
  'advisory_contract_id', 'contract_title', 'contract_counterparty',
])

interface LegalRequestFormProps {
  data:        LegalRequestFormData
  errors:      Partial<Record<keyof LegalRequestFormData, string>> & { [key: string]: string | undefined }
  processing:  boolean
  clients:     ClientOption[]
  /** Representatives of the currently-selected company only. */
  contacts:    Pick<ClientContact, 'id' | 'name' | 'position' | 'is_primary'>[]
  /** Contracts of the currently-selected company only — same reasoning as contacts. */
  contracts?:  ContractOption[]
  users:       { id: string; name: string }[]
  /** Hides the assignee field for anyone without `advisory.requests.assign`. */
  canAssign:   boolean
  onChange:    <K extends keyof LegalRequestFormData>(key: K, value: LegalRequestFormData[K]) => void
  onSubmit:    (e: React.FormEvent) => void
  submitLabel: string
  submitIcon?: React.ReactNode
  /** Shown next to the actions when the record has unsaved edits. */
  dirty?:      boolean
  /** Edit mode: a request never changes company once registered — the select is shown locked. */
  clientLocked?: boolean
  /** The company has already been asked to approve — the flag can no longer change. */
  approvalLocked?: boolean
}

export function LegalRequestForm({
  data, errors, processing, clients, contacts, contracts = [], users, canAssign,
  onChange, onSubmit, submitLabel, submitIcon, dirty, clientLocked = false, approvalLocked = false,
}: LegalRequestFormProps) {
  const types      = useLookup('legal_request_type')
  const priorities = useLookup('task_priority')

  // 422s that don't map to a field (and 500s surfaced by Inertia) would otherwise
  // vanish — the form would just sit there having "done nothing".
  const rootErrors = Object.entries(errors).filter(([key, msg]) => msg && !FIELD_KEYS.has(key))

  /**
   * Representatives are fetched per company rather than shipped for every client
   * up front — that payload grows as clients × contacts. One partial reload, one
   * indexed lookup on `client_contacts.client_id`.
   */
  function pickClient(clientId: string) {
    onChange('client_id', clientId)
    onChange('contact_id', '')   // last company's representative is not this one's

    // Switching to an individual hides both company-only fields; clearing the
    // department too stops a value the operator can no longer see from being
    // submitted with the form.
    // The contract list belongs to one company too — a stale selection would
    // attach this review to a stranger's document.
    onChange('advisory_contract_id', '')

    if (clients.find((c) => c.id === clientId)?.type !== COMPANY) {
      onChange('requesting_department', '')
      return
    }

    router.reload({ only: ['contacts', 'contracts'], data: { client_id: clientId } })
  }

  const dueIn = daysUntil(data.due_date)

  // The representative field is meaningless for an individual client: there is
  // nobody standing between them and the firm, and `contact_id` stays null.
  // Hidden rather than disabled — a control that can never be used is not an
  // affordance, it is a question the operator has to answer with "ignore me".
  const selectedClient   = clients.find((c) => c.id === data.client_id)
  const isCompany        = selectedClient?.type === COMPANY
  const isContractReview = data.type === CONTRACT_REVIEW_TYPE

  return (
    <form onSubmit={onSubmit} noValidate>
      <motion.div variants={STACK} initial="initial" animate="animate" className="space-y-5">

        {rootErrors.length > 0 && (
          <motion.div variants={RISE}>
            <div className={cn('flex items-start gap-2.5 rounded-lg px-[15px] py-[13px] text-[13.5px] ring-1 ring-inset ring-black/[0.04]', T.danger)} role="alert">
              <AlertCircle className="mt-px size-[18px] shrink-0" />
              <div className="leading-relaxed">
                <div className="font-bold">تعذّر حفظ الطلب</div>
                <ul className="mt-1 space-y-0.5">
                  {rootErrors.map(([key, msg]) => <li key={key}>{msg}</li>)}
                </ul>
              </div>
            </div>
          </motion.div>
        )}

        {/* ── Company & requester ─────────────────────────────────────────── */}
        <motion.div variants={RISE}>
          <FormSection
            icon={<Building2 className="size-[18px]" />}
            title="العميل والجهة الطالبة"
            description="لمن هذا الطلب، ومن طلبه"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <FormField
                label="العميل"
                required
                error={errors.client_id}
                htmlFor="request-client"
                describedById="request-client-msg"
                className="lg:col-span-2"
              >
                <Select
                  id="request-client"
                  value={data.client_id}
                  onChange={(e) => pickClient(e.target.value)}
                  disabled={clientLocked}
                  error={!!errors.client_id}
                  aria-invalid={!!errors.client_id}
                  aria-describedby="request-client-msg"
                >
                  <option value="">— اختر العميل —</option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>{c.company_name || c.name}</option>
                  ))}
                </Select>
              </FormField>

              {isCompany && (
                <FormField
                  label="الممثل الطالب"
                  error={errors.contact_id}
                  htmlFor="request-contact"
                  describedById="request-contact-msg"
                  helper={contacts.length > 0
                    ? 'من طلب الخدمة داخل الشركة — إسناد وصفي، لا يمنح أي صلاحية دخول.'
                    : undefined}
                >
                  <Select
                    id="request-contact"
                    value={data.contact_id}
                    onChange={(e) => onChange('contact_id', e.target.value)}
                    disabled={contacts.length === 0}
                    error={!!errors.contact_id}
                    aria-invalid={!!errors.contact_id}
                    aria-describedby="request-contact-msg"
                  >
                    <option value="">— بدون ممثل محدد —</option>
                    {contacts.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}{c.position ? ` — ${c.position}` : ''}
                      </option>
                    ))}
                  </Select>
                  {/* A dead end is worse than an empty list: the company file is
                      where representatives are added, so link straight to it. */}
                  {contacts.length === 0 && (
                    <p id="request-contact-msg" className="text-xs text-slate-500">
                      لا ممثلون مسجّلون بعد —{' '}
                      <a
                        href={`/advisory/companies/${data.client_id}?tab=contacts`}
                        className="rounded font-bold text-[#b8902a] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9a227]/45"
                      >
                        أضف ممثلاً ›
                      </a>
                    </p>
                  )}
                </FormField>
              )}

              {/* Departments are a company concept too — an individual has none. */}
              {isCompany && (
                <FormField
                  label="الإدارة الطالبة"
                  error={errors.requesting_department}
                  htmlFor="request-department"
                  describedById="request-department-msg"
                  helper="نص حر — الإدارات تختلف من شركة لأخرى."
                >
                  <Input
                    id="request-department"
                    value={data.requesting_department}
                    onChange={(e) => onChange('requesting_department', e.target.value)}
                    placeholder="مثال: إدارة المشتريات"
                    maxLength={150}
                    error={!!errors.requesting_department}
                    aria-invalid={!!errors.requesting_department}
                    aria-describedby="request-department-msg"
                  />
                </FormField>
              )}

              {!data.client_id && (
                <p className="self-center text-[12.5px] text-[#8a94a6] lg:col-span-2">
                  اختر العميل أولاً — تظهر بعده حقول الشركة إن كان العميل شركة.
                </p>
              )}
            </div>
          </FormSection>
        </motion.div>

        {/* ── Classification ──────────────────────────────────────────────── */}
        <motion.div variants={RISE}>
          <FormSection
            icon={<FileText className="size-[18px]" />}
            title="تصنيف الطلب"
            description="نوعه وأولويته وما هو مطلوب بالضبط"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <FormField
                label="نوع الطلب"
                required
                error={errors.type}
                htmlFor="request-type"
                describedById="request-type-msg"
              >
                <Select
                  id="request-type"
                  value={data.type}
                  onChange={(e) => onChange('type', e.target.value)}
                  error={!!errors.type}
                  aria-invalid={!!errors.type}
                  aria-describedby="request-type-msg"
                >
                  <option value="">— اختر النوع —</option>
                  {types.options.map((t) => (
                    <option key={t.value} value={t.value}>{t.label}</option>
                  ))}
                </Select>
              </FormField>

              {/* A contract review must have something to review (D-08). Pick an
                  existing contract to add this review to its history — the
                  normal shape once a document has been through the office more
                  than once — or leave it blank and describe the document, and
                  the system registers it. The link is never enforced by refusing
                  the form. */}
              {isContractReview && (
                <FormField
                  label="العقد المُراجَع"
                  error={errors.advisory_contract_id}
                  helper={data.client_id
                    ? (contracts.length ? 'اختر عقداً قائماً لتُضاف المراجعة إلى سجله، أو اتركه لتسجيل عقد جديد.' : 'لا عقود مسجّلة لهذه الشركة — سيُسجَّل عقد جديد تلقائياً.')
                    : 'اختر العميل أولاً.'}
                  htmlFor="request-contract"
                  describedById="request-contract-msg"
                >
                  <Select
                    id="request-contract"
                    value={data.advisory_contract_id}
                    onChange={(e) => onChange('advisory_contract_id', e.target.value)}
                    disabled={!data.client_id || contracts.length === 0}
                    error={!!errors.advisory_contract_id}
                    aria-describedby="request-contract-msg"
                  >
                    <option value="">— عقد جديد —</option>
                    {contracts.map((c) => (
                      <option key={c.id} value={c.id}>{c.contract_number} — {c.title}</option>
                    ))}
                  </Select>
                </FormField>
              )}

              {isContractReview && !data.advisory_contract_id && (
                <>
                  <FormField
                    label="اسم العقد الجديد"
                    error={errors.contract_title}
                    helper="اتركه فارغاً ليُستخدم موضوع الطلب."
                    htmlFor="request-contract-title"
                  >
                    <Input
                      id="request-contract-title"
                      value={data.contract_title}
                      onChange={(e) => onChange('contract_title', e.target.value)}
                      placeholder="مثال: عقد توريد أجهزة مكتبية"
                      maxLength={300}
                      error={!!errors.contract_title}
                    />
                  </FormField>

                  <FormField
                    label="الطرف الآخر"
                    error={errors.contract_counterparty}
                    htmlFor="request-contract-counterparty"
                  >
                    <Input
                      id="request-contract-counterparty"
                      value={data.contract_counterparty}
                      onChange={(e) => onChange('contract_counterparty', e.target.value)}
                      placeholder="مثال: مؤسسة الرياض للتجارة"
                      maxLength={200}
                      error={!!errors.contract_counterparty}
                    />
                  </FormField>
                </>
              )}

              <FormField
                label="الأولوية"
                required
                error={errors.priority}
                htmlFor="request-priority"
                describedById="request-priority-msg"
              >
                <Select
                  id="request-priority"
                  value={data.priority}
                  onChange={(e) => onChange('priority', e.target.value)}
                  error={!!errors.priority}
                  aria-invalid={!!errors.priority}
                  aria-describedby="request-priority-msg"
                >
                  {priorities.options.map((p) => (
                    <option key={p.value} value={p.value}>{p.label}</option>
                  ))}
                </Select>
              </FormField>

              <FormField
                label="موضوع الطلب"
                required
                error={errors.subject}
                htmlFor="request-subject"
                describedById="request-subject-msg"
                helper="جملة واحدة تصف المطلوب — تظهر في القائمة وفي إشعار المستشار."
                className="lg:col-span-2"
              >
                <Input
                  id="request-subject"
                  value={data.subject}
                  onChange={(e) => onChange('subject', e.target.value)}
                  placeholder="مثال: مراجعة عقد توريد مواد بناء مع مؤسسة النخبة"
                  maxLength={300}
                  error={!!errors.subject}
                  aria-invalid={!!errors.subject}
                  aria-describedby="request-subject-msg"
                />
              </FormField>

              <FormField
                label="تفاصيل الطلب"
                error={errors.description}
                htmlFor="request-description"
                describedById="request-description-msg"
                className="lg:col-span-4"
              >
                <Textarea
                  id="request-description"
                  value={data.description}
                  onChange={(e) => onChange('description', e.target.value)}
                  placeholder="الخلفية، المستندات المتاحة، والنتيجة المطلوبة من المكتب..."
                  rows={4}
                  error={!!errors.description}
                  aria-invalid={!!errors.description}
                  aria-describedby="request-description-msg"
                />
              </FormField>
            </div>
          </FormSection>
        </motion.div>

        {/* ── Execution & timing ──────────────────────────────────────────── */}
        <motion.div variants={RISE}>
          <FormSection
            icon={<CalendarClock className="size-[18px]" />}
            title="التنفيذ والاستحقاق"
            description="من ينفّذه، ومتى يجب أن ينتهي"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {canAssign && (
                <FormField
                  label="المُسند إليه"
                  error={errors.assigned_to}
                  htmlFor="request-assignee"
                  describedById="request-assignee-msg"
                  helper="اتركه فارغاً ليصل الطلب لصندوق «غير المُسنَدة» ويوزَّع لاحقاً."
                >
                  <Select
                    id="request-assignee"
                    value={data.assigned_to}
                    onChange={(e) => onChange('assigned_to', e.target.value)}
                    error={!!errors.assigned_to}
                    aria-invalid={!!errors.assigned_to}
                    aria-describedby="request-assignee-msg"
                  >
                    <option value="">— بلا إسناد الآن —</option>
                    {users.map((u) => (
                      <option key={u.id} value={u.id}>{u.name}</option>
                    ))}
                  </Select>
                </FormField>
              )}

              <FormField
                label="تاريخ الاستحقاق"
                error={errors.due_date}
                htmlFor="request-due"
                describedById="request-due-msg"
              >
                <Input
                  id="request-due"
                  type="date"
                  value={data.due_date}
                  onChange={(e) => onChange('due_date', e.target.value)}
                  dir="ltr"
                  error={!!errors.due_date}
                  aria-invalid={!!errors.due_date}
                  aria-describedby="request-due-msg"
                />
              </FormField>

              <FormField
                label="المدة المتوقعة (أيام عمل)"
                error={errors.expected_days}
                htmlFor="request-expected"
                describedById="request-expected-msg"
              >
                <Input
                  id="request-expected"
                  type="number"
                  min={1}
                  max={365}
                  value={data.expected_days}
                  onChange={(e) => onChange('expected_days', e.target.value)}
                  dir="ltr"
                  placeholder="مثال: 5"
                  error={!!errors.expected_days}
                  aria-invalid={!!errors.expected_days}
                  aria-describedby="request-expected-msg"
                />
              </FormField>

              {/* Derived preview — resolved during render, no round trip */}
              <div className={cn(canAssign ? 'lg:col-span-4' : 'lg:col-span-2')}>
                <div className="h-full rounded-xl border border-[#e3e8f0] bg-[#fafbfd] p-4">
                  {data.due_date ? (
                    <div className="flex items-start gap-2 text-[13px] leading-relaxed text-[#1c2434]">
                      <CalendarClock className="mt-0.5 size-3.5 shrink-0 text-[#8a94a6]" />
                      <span>
                        يستحق يوم <span className="font-bold">{fmtCalendar(data.due_date)}</span>
                        {dueIn !== null && (
                          <span className={cn('ms-1 text-[12px]', dueIn < 0 ? 'font-bold text-[#d24a4a]' : 'text-[#5b6677]')}>
                            {dueIn < 0 ? `(قبل ${Math.abs(dueIn)} يوماً من اليوم)` : dueIn === 0 ? '(اليوم)' : `(بعد ${dueIn} يوماً)`}
                          </span>
                        )}
                      </span>
                    </div>
                  ) : (
                    <p className="text-[13px] text-[#8a94a6]">
                      بلا تاريخ استحقاق لن يظهر الطلب في قوائم المتأخرات — حدّده متى أمكن.
                    </p>
                  )}
                </div>
              </div>

              {/* Client approval — decides whether the internal review continues
                  to the company (D-05) or completes on the spot. */}
              <div className="lg:col-span-4">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e3e8f0] bg-white p-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-[13.5px] font-bold text-[#1c2434]">
                      <UserCheck className="size-4 text-[#8a94a6]" />
                      يتطلب اعتماد الشركة بعد المراجعة الداخلية
                    </div>
                    <p className="mt-1 text-[12px] leading-relaxed text-[#8a94a6]">
                      {approvalLocked
                        ? 'أُرسل الطلب لاعتماد الشركة — لا يمكن تغيير هذا الشرط الآن.'
                        : 'عند تفعيله يمرّ الطلب على الشركة قبل إغلاقه، ولا يُنجز داخلياً ما دامت بوابتها مفعّلة.'}
                    </p>
                    {errors.requires_client_approval && (
                      <p className="mt-1 text-[12px] text-[#d24a4a]">{errors.requires_client_approval}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={data.requires_client_approval}
                    aria-label="يتطلب اعتماد الشركة"
                    onClick={() => onChange('requires_client_approval', !data.requires_client_approval)}
                    disabled={approvalLocked}
                    dir="ltr"
                    className={cn(
                      'relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors',
                      'disabled:cursor-not-allowed disabled:opacity-60',
                      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9a227]/45',
                      data.requires_client_approval ? 'bg-[#111d3c]' : 'bg-slate-300',
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        'block h-5 w-5 rounded-full bg-white shadow-md transition-transform',
                        data.requires_client_approval ? 'translate-x-5' : 'translate-x-0',
                      )}
                    />
                  </button>
                </div>
              </div>
            </div>
          </FormSection>
        </motion.div>

        <motion.div variants={RISE} className="flex flex-wrap items-center gap-3">
          <FormActions submitLabel={submitLabel} submitIcon={submitIcon} processing={processing} />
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
