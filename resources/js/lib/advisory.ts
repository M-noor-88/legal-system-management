import { T } from '@/Components/shared/DetailKit'
import { dueRiskLevel, type DueRisk } from '@/lib/dates'

/**
 * `legal_requests.status` is the fixed `LegalRequestStatus` PHP enum (no lookup
 * group), so its label + tone are code-owned and belong in exactly one place —
 * the index table, the status tabs and the request record all read from here.
 *
 * `type` and `priority` are the opposite: admin-managed master data. Read them
 * through `useLookup('legal_request_type')` / `useLookup('task_priority')`,
 * never from a constant in this file.
 */
export const REQUEST_STATUS: Record<string, { label: string; tone: string }> = {
  new:            { label: 'جديد',                     tone: T.info },
  in_progress:    { label: 'قيد التنفيذ',              tone: 'bg-[#f1ebfb] text-[#7c5cd6]' },
  under_review:   { label: 'بانتظار الاعتماد الداخلي', tone: T.gold },
  pending_client: { label: 'بانتظار اعتماد الشركة',    tone: T.warning },
  completed:      { label: 'منجز',                     tone: T.success },
  converted:      { label: 'محوّل إلى قضية',           tone: 'bg-[#e6f0fb] text-[#27406f]' },
  cancelled:      { label: 'ملغى',                     tone: T.neutral },
}

export function requestStatus(status?: string | null) {
  return (status && REQUEST_STATUS[status]) || { label: status ?? '—', tone: T.neutral }
}

/**
 * A request in a terminal state: no transition leaves it, so no due date can
 * make it "late" and no action button applies. Mirrors
 * `LegalRequestStatus::isFinal()` — keep the two in step.
 */
export function isRequestFinal(status?: string | null): boolean {
  return status === 'converted' || status === 'cancelled'
}

/** Terminal *or* completed — i.e. the work is done, whatever happens next. */
export function isRequestClosed(status?: string | null): boolean {
  return isRequestFinal(status) || status === 'completed'
}

/**
 * The one request type that implies a second record (D-08) — mirrors
 * `AdvisoryContractService::REVIEW_TYPE`.
 *
 * A literal KEY rather than an enum case, because request types are
 * admin-managed master data and `LegalRequestType` is only their seed source:
 * the key is the stable thing, the label is not. It lives here rather than in
 * the form because a contract's page links into that form pre-selecting it.
 */
export const CONTRACT_REVIEW_TYPE = 'contract_review'

export const REQUEST_SOURCE: Record<string, string> = {
  staff:  'تسجيل من المكتب',
  portal: 'وارد من بوابة الشركة',
}

/**
 * The single risk read for a request's due date. Same level arithmetic as a
 * task (see `dueRiskLevel`), different Arabic — «طلب» is masculine.
 *
 * `due_date` is nullable on a request, unlike a task: a request with no deadline
 * simply has no risk, which is what the `none` level says.
 */
export function requestDueRisk(dueDate?: string | null, status?: string | null): {
  risk: DueRisk
  days: number | null
  /** Relative phrase, e.g. «متأخر منذ ٣ أيام». Null when there is nothing to say. */
  text: string | null
  tone: string
} {
  const { risk, days } = dueRiskLevel(dueDate, isRequestClosed(status))

  switch (risk) {
    case 'done':
      return { risk, days, text: null, tone: T.success }
    case 'none':
      return { risk, days, text: null, tone: T.neutral }
    case 'overdue': {
      const n = Math.abs(days as number)
      const text = n === 1 ? 'متأخر منذ أمس'
        : n === 2 ? 'متأخر منذ يومين'
        : `متأخر منذ ${n} أيام`
      return { risk, days, text, tone: T.danger }
    }
    case 'today':
      return { risk, days, text: 'يستحق اليوم', tone: T.gold }
    case 'soon':
      return days === 1
        ? { risk, days, text: 'يستحق غداً', tone: T.gold }
        : { risk, days, text: 'بعد يومين', tone: T.warning }
    default:
      return { risk, days, text: `بعد ${days} أيام`, tone: T.info }
  }
}

/** Sort keys the index toolbar offers. Mirrors `LegalRequestController::SORTS`. */
export const REQUEST_SORTS: { value: string; label: string }[] = [
  { value: 'created_at',     label: 'تاريخ التسجيل' },
  { value: 'due_date',       label: 'تاريخ الاستحقاق' },
  { value: 'priority',       label: 'الأولوية' },
  { value: 'status',         label: 'الحالة' },
  { value: 'request_number', label: 'رقم الطلب' },
  { value: 'subject',        label: 'الموضوع' },
]

/** Due-date windows the index offers. Mirrors the controller's allow-list. */
export const DUE_WINDOWS: { value: string; label: string }[] = [
  { value: 'overdue', label: 'متأخرة عن موعدها' },
  { value: 'today',   label: 'تستحق اليوم' },
  { value: 'week',    label: 'خلال 7 أيام' },
]

/**
 * The transitions the office UI may request, with the verb the operator reads.
 *
 * `converted` is absent and stays absent: it is not a status somebody picks but
 * the by-product of opening a case, so it travels through its own screen
 * (`/advisory/requests/{id}/convert`) with the case's mandatory fields. The
 * *availability* of each verb is decided by the server and arrives as
 * `request.can`; this map only supplies the wording.
 */
export const TRANSITION_LABEL: Record<string, string> = {
  under_review:   'إرسال للمراجعة الداخلية',
  pending_client: 'إرسال لاعتماد الشركة',
  completed:      'اعتماد وإنجاز الطلب',
  in_progress:    'إرجاع للتنفيذ',
  cancelled:      'إلغاء الطلب',
}

/**
 * The same seven statuses as the company reads them, folded into the three
 * states it can actually distinguish: something is waiting on us, the office is
 * working, or it is over.
 *
 * Showing a client «بانتظار الاعتماد الداخلي» describes a queue inside the firm
 * that they have no part in and cannot act on.
 */
export const PORTAL_STATUS: Record<string, { label: string; tone: string }> = {
  new:            { label: 'قيد الاستلام',     tone: T.info },
  in_progress:    { label: 'جارٍ العمل عليه',   tone: T.info },
  under_review:   { label: 'جارٍ العمل عليه',   tone: T.info },
  pending_client: { label: 'بانتظار اعتمادكم', tone: T.warning },
  completed:      { label: 'منجز',             tone: T.success },
  converted:      { label: 'تحوّل إلى قضية',    tone: 'bg-[#e6f0fb] text-[#27406f]' },
  cancelled:      { label: 'ملغى',             tone: T.neutral },
}

export function portalStatus(status?: string | null) {
  return (status && PORTAL_STATUS[status]) || { label: status ?? '—', tone: T.neutral }
}

/** Human file size — shared by the office and portal attachment lists. */
export function fileSize(bytes?: number | null): string {
  if (!bytes) return '—'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

/** How many of a request's tasks are done, as a whole percent. */
export function taskProgress(total?: number, completed?: number): number {
  if (!total) return 0
  return Math.round(((completed ?? 0) / total) * 100)
}

/* ── Company legal file ────────────────────────────────────────────────────── */

export interface CompanyRisk {
  key:   'no_team' | 'no_contacts' | 'overdue'
  label: string
  tone:  string
  /** One sentence stating the consequence — used by the detail banners. */
  detail: string
}

/**
 * What is wrong with this company's legal file, in severity order.
 *
 * These are the two silent failures the file exists to surface. A company with
 * no legal team is one nobody in the firm owns — its alerts reach no inbox. A
 * company with no representatives cannot have its requests attributed to a
 * person, so «الممثل الطالب» on the request form is permanently empty for it.
 * Neither shows up anywhere else until somebody notices, which is exactly why
 * they get a tone here rather than a footnote.
 */
export function companyRisks(company: {
  legal_team_count?: number
  contacts_count?: number
  overdue_requests_count?: number
}): CompanyRisk[] {
  const risks: CompanyRisk[] = []

  if (!company.legal_team_count) {
    risks.push({
      key: 'no_team',
      label: 'بلا فريق قانوني',
      tone: T.danger,
      detail: 'لم يُعيَّن أحد من المكتب على هذه الشركة — لن تصل تنبيهاتها لمسؤول بعينه.',
    })
  }

  if (!company.contacts_count) {
    risks.push({
      key: 'no_contacts',
      label: 'بلا ممثلين',
      tone: T.warning,
      detail: 'لا يوجد ممثلون مسجّلون، فلا يمكن نسبة طلبات هذه الشركة إلى شخص بعينه.',
    })
  }

  if (company.overdue_requests_count) {
    risks.push({
      key: 'overdue',
      label: 'طلبات متأخرة',
      tone: T.danger,
      detail: 'لدى هذه الشركة طلبات تجاوزت موعد استحقاقها دون إنجاز.',
    })
  }

  return risks
}

/** Display name for a client row: the trade name when there is one. */
export function clientLabel(client?: { company_name?: string | null; name?: string } | null): string {
  if (!client) return '—'
  return client.company_name || client.name || '—'
}

/* ── Company contracts (S6, D-08) ──────────────────────────────────────────── */

/**
 * `advisory_contracts.stage` is the fixed `AdvisoryContractStage` PHP enum, so
 * its label and tone are code-owned and live here — exactly as request statuses
 * do. `type` is the opposite: read it through `useLookup('advisory_contract_type')`.
 */
export const CONTRACT_STAGE: Record<string, { label: string; tone: string }> = {
  draft:        { label: 'مسوّدة',        tone: T.neutral },
  under_review: { label: 'قيد المراجعة',  tone: 'bg-[#f1ebfb] text-[#7c5cd6]' },
  reviewed:     { label: 'تمّت مراجعته',  tone: T.gold },
  signed:       { label: 'موقّع',         tone: T.success },
  expired:      { label: 'منتهٍ',         tone: T.danger },
  archived:     { label: 'مؤرشف',         tone: T.neutral },
}

export function contractStage(stage?: string | null) {
  return (stage && CONTRACT_STAGE[stage]) || { label: stage ?? '—', tone: T.neutral }
}

/**
 * The two stages the system computes and the office cannot pick — mirrors
 * `AdvisoryContractStage::isDerived()`.
 *
 * The form reads this to explain WHY the current stage is not in the select,
 * rather than silently offering a shorter list than the badge above it shows.
 */
export const DERIVED_STAGES = ['under_review', 'reviewed', 'expired'] as const

export function isDerivedStage(stage?: string | null): boolean {
  return (DERIVED_STAGES as readonly string[]).includes(stage ?? '')
}

/** Sort keys the contracts toolbar offers. Mirrors `AdvisoryContractController::SORTS`. */
export const CONTRACT_SORTS: { value: string; label: string }[] = [
  { value: 'created_at',      label: 'تاريخ التسجيل' },
  { value: 'end_date',        label: 'تاريخ الانتهاء' },
  { value: 'renewal_date',    label: 'موعد التجديد' },
  { value: 'contract_number', label: 'رقم العقد' },
  { value: 'title',           label: 'عنوان العقد' },
]

export const CONTRACT_WINDOWS: { value: string; label: string }[] = [
  { value: '30', label: 'خلال 30 يوماً' },
  { value: '60', label: 'خلال 60 يوماً' },
  { value: '90', label: 'خلال 90 يوماً' },
]

/**
 * How urgent a contract's end date is.
 *
 * Distinct from `requestDueRisk` rather than shared with it: a request is late
 * or it is not, whereas a contract that has passed its end date has not "missed
 * a deadline" — it has LAPSED, which is a different fact and different Arabic.
 * An archived contract has no urgency at all, whatever its dates say.
 */
export function contractExpiryRisk(endDate?: string | null, stage?: string | null): {
  risk: DueRisk
  days: number | null
  text: string | null
  tone: string
} {
  const settled = stage === 'archived'
  const { risk, days } = dueRiskLevel(endDate, settled)

  switch (risk) {
    case 'done':
    case 'none':
      return { risk, days, text: null, tone: T.neutral }
    case 'overdue': {
      const n = Math.abs(days as number)
      return { risk, days, text: n === 1 ? 'انتهى أمس' : `انتهى منذ ${n} يوماً`, tone: T.danger }
    }
    case 'today':
      return { risk, days, text: 'ينتهي اليوم', tone: T.danger }
    case 'soon':
      return { risk, days, text: days === 1 ? 'ينتهي غداً' : `ينتهي بعد ${days} أيام`, tone: T.warning }
    default:
      return { risk, days, text: `ينتهي بعد ${days} يوماً`, tone: T.info }
  }
}

/* ── Obligations (S6, D-13) ────────────────────────────────────────────────── */

export const OBLIGATION_STATUS: Record<string, { label: string; tone: string }> = {
  open:      { label: 'مفتوح',  tone: T.info },
  overdue:   { label: 'متأخر',  tone: T.danger },
  done:      { label: 'منجز',   tone: T.success },
  cancelled: { label: 'ملغى',   tone: T.neutral },
}

export function obligationStatus(status?: string | null) {
  return (status && OBLIGATION_STATUS[status]) || { label: status ?? '—', tone: T.neutral }
}

/** Still needs someone to act — mirrors `ObligationStatus::isLive()`. */
export function isObligationLive(status?: string | null): boolean {
  return status === 'open' || status === 'overdue'
}

export const RECURRENCE_LABEL: Record<string, string> = {
  none:        'لا يتكرر',
  monthly:     'شهري',
  quarterly:   'ربع سنوي',
  semi_annual: 'نصف سنوي',
  annual:      'سنوي',
}

export function recurrenceLabel(recurrence?: string | null): string {
  return (recurrence && RECURRENCE_LABEL[recurrence]) || '—'
}

/**
 * The due-date read for an obligation.
 *
 * A sibling of `requestDueRisk` rather than a reuse of it, and not out of
 * carelessness: Arabic agreement follows the noun, so «الطلب متأخر» and
 * «الالتزام متأخر» diverge as soon as the phrasing gets longer than one word.
 * Sharing one function would force a gender-neutral wording on both, which
 * reads like a translation rather than a sentence.
 */
export function obligationDueRisk(dueDate?: string | null, status?: string | null): {
  risk: DueRisk
  days: number | null
  text: string | null
  tone: string
} {
  const { risk, days } = dueRiskLevel(dueDate, !isObligationLive(status))

  switch (risk) {
    case 'done':
    case 'none':
      return { risk, days, text: null, tone: T.neutral }
    case 'overdue': {
      const n = Math.abs(days as number)
      const text = n === 1 ? 'فات موعده أمس'
        : n === 2 ? 'فات موعده قبل يومين'
        : `فات موعده منذ ${n} أيام`
      return { risk, days, text, tone: T.danger }
    }
    case 'today':
      return { risk, days, text: 'يستحق اليوم', tone: T.gold }
    case 'soon':
      return days === 1
        ? { risk, days, text: 'يستحق غداً', tone: T.gold }
        : { risk, days, text: 'بعد يومين', tone: T.warning }
    default:
      return { risk, days, text: `بعد ${days} يوماً`, tone: T.info }
  }
}

/** The date buckets the obligations tab strip offers. Mirrors the controller. */
export const OBLIGATION_BUCKETS: { value: string | null; label: string }[] = [
  { value: null,      label: 'الكل' },
  { value: 'overdue', label: 'متأخرة' },
  { value: 'week',    label: 'هذا الأسبوع' },
  { value: 'month',   label: 'هذا الشهر' },
  { value: 'later',   label: 'لاحقاً' },
  { value: 'done',    label: 'منتهية' },
]

export const OBLIGATION_SORTS: { value: string; label: string }[] = [
  { value: 'due_date',   label: 'تاريخ الاستحقاق' },
  { value: 'created_at', label: 'تاريخ التسجيل' },
  { value: 'title',      label: 'العنوان' },
  { value: 'status',     label: 'الحالة' },
]
