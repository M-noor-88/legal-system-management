import { ClipboardList, AlertCircle, Bell, CalendarClock } from 'lucide-react'
import { motion } from 'framer-motion'
import { FormField, Input, Select, Textarea } from '@/Components/ui/FormField'
import { STACK, RISE, FormSection, FormActions, T } from '@/Components/shared/DetailKit'
import { useFeatures } from '@/lib/features'
import { useLookup } from '@/lib/lookups'
import { REMINDER_OPTIONS, reminderLabel } from '@/lib/reminders'
import { addCalendarDays, daysUntil, fmtCalendar, todayKey } from '@/lib/dates'
import { cn } from '@/lib/utils'

export interface CaseOption {
  id: string
  case_number: string
  subject: string
  /** Present on the edit form so a closed-but-still-linked case can be labelled. */
  status?: string
}

export interface LegalRequestOption {
  id: string
  request_number: string
  subject: string
  /** Present on the edit form so a closed-but-still-linked request can be labelled. */
  status?: string
}

export interface TaskFormData {
  title:            string
  case_id:          string
  legal_request_id: string
  assigned_to:      string
  priority:         string
  due_date:         string
  reminder_days:    number
  description:      string
}

interface TaskFormProps {
  data:          TaskFormData
  errors:        Partial<Record<keyof TaskFormData, string>> & { [key: string]: string | undefined }
  processing:    boolean
  cases:         CaseOption[]
  legalRequests: LegalRequestOption[]
  users:         { id: string; name: string }[]
  onChange:    <K extends keyof TaskFormData>(key: K, value: TaskFormData[K]) => void
  onSubmit:    (e: React.FormEvent) => void
  submitLabel: string
  submitIcon?: React.ReactNode
  /** Shown next to the actions when the record has unsaved edits. */
  dirty?:      boolean
  /** Create only — a due date in the past is almost always a typo on a new task. */
  minDueDate?: string
}

const OPEN_CASE_STATUSES = ['active', 'new']
const OPEN_REQUEST_STATUSES = ['new', 'in_progress', 'under_review', 'pending_client']

export function TaskForm({
  data, errors, processing, cases, legalRequests, users,
  onChange, onSubmit, submitLabel, submitIcon, dirty, minDueDate,
}: TaskFormProps) {
  const priorities = useLookup('task_priority')
  const advisory = useFeatures().enabled('advisory')

  // 422s that don't map to a field (and 500s surfaced by Inertia) would otherwise
  // vanish — the form would just sit there having "done nothing".
  const fieldKeys = new Set<string>(['title', 'case_id', 'legal_request_id', 'assigned_to', 'priority', 'due_date', 'reminder_days', 'description'])
  const rootErrors = Object.entries(errors).filter(([key, msg]) => msg && !fieldKeys.has(key))

  const reminderDate = addCalendarDays(data.due_date, -data.reminder_days)
  const dueIn = daysUntil(data.due_date)
  const remindIn = daysUntil(reminderDate)

  return (
    <form onSubmit={onSubmit} noValidate>
      <motion.div variants={STACK} initial="initial" animate="animate" className="space-y-5">

        {rootErrors.length > 0 && (
          <motion.div variants={RISE}>
            <div className={cn('flex items-start gap-2.5 rounded-lg px-[15px] py-[13px] text-[13.5px] ring-1 ring-inset ring-black/[0.04]', T.danger)} role="alert">
              <AlertCircle className="mt-px size-[18px] shrink-0" />
              <div className="leading-relaxed">
                <div className="font-bold">تعذّر حفظ المهمة</div>
                <ul className="mt-1 space-y-0.5">
                  {rootErrors.map(([key, msg]) => <li key={key}>{msg}</li>)}
                </ul>
              </div>
            </div>
          </motion.div>
        )}

        {/* ── Task details ────────────────────────────────────────────────── */}
        <motion.div variants={RISE}>
          <FormSection
            icon={<ClipboardList className="size-[18px]" />}
            title="معلومات المهمة"
            description="العنوان والقضية المرتبطة ومسؤول التنفيذ"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <FormField
                label="عنوان المهمة"
                required
                error={errors.title}
                htmlFor="task-title"
                describedById="task-title-msg"
                helper="جملة واحدة تصف المطلوب — يقرأها المسؤول في قائمة مهامه."
                className="lg:col-span-2"
              >
                <Input
                  id="task-title"
                  value={data.title}
                  onChange={(e) => onChange('title', e.target.value)}
                  placeholder="مثال: إعداد مذكرة الرد على لائحة الدعوى"
                  error={!!errors.title}
                  aria-invalid={!!errors.title}
                  aria-describedby="task-title-msg"
                  maxLength={255}
                />
              </FormField>

              <FormField
                label="القضية المرتبطة"
                error={errors.case_id}
                htmlFor="task-case"
                describedById="task-case-msg"
                helper="اتركها فارغة للمهام الإدارية غير المرتبطة بقضية."
                className="lg:col-span-2"
              >
                <Select
                  id="task-case"
                  value={data.case_id}
                  onChange={(e) => onChange('case_id', e.target.value)}
                  error={!!errors.case_id}
                  aria-invalid={!!errors.case_id}
                  aria-describedby="task-case-msg"
                >
                  <option value="">— بدون قضية محددة —</option>
                  {cases.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.case_number} — {c.subject}
                      {c.status && !OPEN_CASE_STATUSES.includes(c.status) ? ' (قضية مغلقة)' : ''}
                    </option>
                  ))}
                </Select>
              </FormField>

              {/* D-14 — a task may hang off a case, a request, both, or
                  neither. The two selects are deliberately independent.
                  Absent where the office did not buy the advisory module: the
                  server drops the `legal_request_id` rule there, so a rendered
                  field would be a control whose value is discarded. */}
              {advisory && (
              <FormField
                label="الطلب القانوني المرتبط"
                error={errors.legal_request_id}
                htmlFor="task-request"
                describedById="task-request-msg"
                helper="اربط المهمة بطلب استشاري ليُحتسب تقدّمه منها. مستقل عن القضية — يمكن ضبط أحدهما أو كليهما."
                className="lg:col-span-2"
              >
                <Select
                  id="task-request"
                  value={data.legal_request_id}
                  onChange={(e) => onChange('legal_request_id', e.target.value)}
                  error={!!errors.legal_request_id}
                  aria-invalid={!!errors.legal_request_id}
                  aria-describedby="task-request-msg"
                >
                  <option value="">— بدون طلب محدد —</option>
                  {legalRequests.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.request_number} — {r.subject}
                      {r.status && !OPEN_REQUEST_STATUSES.includes(r.status) ? ' (طلب مغلق)' : ''}
                    </option>
                  ))}
                </Select>
              </FormField>
              )}

              <FormField
                label="مسؤول التنفيذ"
                required
                error={errors.assigned_to}
                htmlFor="task-assignee"
                describedById="task-assignee-msg"
              >
                <Select
                  id="task-assignee"
                  value={data.assigned_to}
                  onChange={(e) => onChange('assigned_to', e.target.value)}
                  error={!!errors.assigned_to}
                  aria-invalid={!!errors.assigned_to}
                  aria-describedby="task-assignee-msg"
                >
                  <option value="">— اختر المسؤول —</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>{u.name}</option>
                  ))}
                </Select>
              </FormField>

              <FormField
                label="الأولوية"
                required
                error={errors.priority}
                htmlFor="task-priority"
                describedById="task-priority-msg"
              >
                <Select
                  id="task-priority"
                  value={data.priority}
                  onChange={(e) => onChange('priority', e.target.value)}
                  error={!!errors.priority}
                  aria-invalid={!!errors.priority}
                  aria-describedby="task-priority-msg"
                >
                  {priorities.options.map((p) => (
                    <option key={p.value} value={p.value}>{p.label}</option>
                  ))}
                </Select>
              </FormField>

              <FormField
                label="الوصف"
                error={errors.description}
                htmlFor="task-description"
                describedById="task-description-msg"
                className="lg:col-span-4"
              >
                <Textarea
                  id="task-description"
                  value={data.description}
                  onChange={(e) => onChange('description', e.target.value)}
                  placeholder="الخطوات المطلوبة، المستندات اللازمة، أو أي سياق يحتاجه المسؤول..."
                  rows={3}
                  error={!!errors.description}
                  aria-invalid={!!errors.description}
                  aria-describedby="task-description-msg"
                />
              </FormField>
            </div>
          </FormSection>
        </motion.div>

        {/* ── Schedule ────────────────────────────────────────────────────── */}
        <motion.div variants={RISE}>
          <FormSection
            icon={<CalendarClock className="size-[18px]" />}
            title="الاستحقاق والتذكير"
            description="متى يجب إنجاز المهمة، ومتى يُنبَّه مسؤول التنفيذ"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <FormField
                label="تاريخ الاستحقاق"
                required
                error={errors.due_date}
                htmlFor="task-due"
                describedById="task-due-msg"
              >
                <Input
                  id="task-due"
                  type="date"
                  value={data.due_date}
                  onChange={(e) => onChange('due_date', e.target.value)}
                  dir="ltr"
                  min={minDueDate}
                  error={!!errors.due_date}
                  aria-invalid={!!errors.due_date}
                  aria-describedby="task-due-msg"
                />
              </FormField>

              <FormField
                label="التذكير"
                error={errors.reminder_days}
                htmlFor="task-reminder"
                describedById="task-reminder-msg"
              >
                <Select
                  id="task-reminder"
                  value={String(data.reminder_days)}
                  onChange={(e) => onChange('reminder_days', Number(e.target.value))}
                  error={!!errors.reminder_days}
                  aria-invalid={!!errors.reminder_days}
                  aria-describedby="task-reminder-msg"
                >
                  {REMINDER_OPTIONS.map((r) => (
                    <option key={r.value} value={r.value}>{r.label}</option>
                  ))}
                </Select>
              </FormField>

              {/* Derived preview — the two dates the operator is actually deciding
                  between, resolved during render so there is no round trip. */}
              <div className="lg:col-span-2">
                <div className="h-full rounded-xl border border-[#e3e8f0] bg-[#fafbfd] p-4">
                  {data.due_date ? (
                    <div className="space-y-2 text-[13px] leading-relaxed text-[#1c2434]">
                      <div className="flex items-start gap-2">
                        <CalendarClock className="mt-0.5 size-3.5 shrink-0 text-[#8a94a6]" />
                        <span>
                          تستحق يوم <span className="font-bold">{fmtCalendar(data.due_date)}</span>
                          {dueIn !== null && (
                            <span className={cn('ms-1 text-[12px]', dueIn < 0 ? 'font-bold text-[#d24a4a]' : 'text-[#5b6677]')}>
                              {dueIn < 0 ? `(قبل ${Math.abs(dueIn)} يوماً من اليوم)` : dueIn === 0 ? '(اليوم)' : `(بعد ${dueIn} يوماً)`}
                            </span>
                          )}
                        </span>
                      </div>
                      <div className="flex items-start gap-2">
                        <Bell className="mt-0.5 size-3.5 shrink-0 text-[#8a94a6]" />
                        <span>
                          يصل التذكير {reminderLabel(data.reminder_days)} — يوم{' '}
                          <span className="font-bold">{fmtCalendar(reminderDate)}</span>
                          {remindIn !== null && remindIn < 0 && (
                            <span className="ms-1 text-[12px] font-bold text-[#d39400]">(موعد التذكير قد مضى)</span>
                          )}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <p className="text-[13px] text-[#8a94a6]">
                      اختر تاريخ استحقاق ليُحتسب موعد التذكير تلقائياً.
                    </p>
                  )}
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

/** Today in calendar terms — the sensible `min` for a new task's due date. */
export const todayCalendarKey = todayKey
