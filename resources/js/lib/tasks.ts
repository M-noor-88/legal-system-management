import { T } from '@/Components/shared/DetailKit'
import { dueRiskLevel, type DueRisk } from '@/lib/dates'

/**
 * `tasks.status` is the fixed `TaskStatus` PHP enum (no lookup group), so its
 * label + tone are code-owned and belong in exactly one place. The index table,
 * the status tabs and the task record all read from here — previously each page
 * carried its own map, which let the same status render three different ways.
 *
 * `tasks.priority` is the opposite: admin-managed master data. Read it through
 * `useLookup('task_priority')`, never from a constant here.
 */
export const TASK_STATUS: Record<string, { label: string; tone: string }> = {
  new:         { label: 'جديدة',       tone: T.info },
  in_progress: { label: 'قيد التنفيذ', tone: 'bg-[#f1ebfb] text-[#7c5cd6]' },
  completed:   { label: 'مكتملة',      tone: T.success },
  overdue:     { label: 'متأخرة',      tone: T.danger },
}

export function taskStatus(status?: string | null) {
  return (status && TASK_STATUS[status]) || { label: status ?? '—', tone: T.neutral }
}

export function isTaskClosed(status?: string | null): boolean {
  return status === 'completed'
}

// The reminder lead times live in lib/reminders — one set for tasks AND
// hearings (LIT-17).

export type { DueRisk }
export { DUE_TEXT_TONE } from '@/lib/dates'

/**
 * The single risk read for a task's due date — drives the tone of the date cell,
 * the relative chip, and the record banner, so all three always agree.
 *
 * The *level* comes from `dueRiskLevel` in `lib/dates` (shared with the advisory
 * lib); only the Arabic wording lives here, because a مهمة is feminine and a
 * طلب is not. `status` is respected: a completed task is never "late".
 */
export function dueRisk(dueDate?: string | null, status?: string | null): {
  risk: DueRisk
  days: number | null
  /** Relative phrase, e.g. «متأخرة منذ ٣ أيام». Null when there is nothing to say. */
  text: string | null
  tone: string
} {
  const { risk, days } = dueRiskLevel(dueDate, isTaskClosed(status))

  switch (risk) {
    case 'done':
      return { risk, days, text: null, tone: T.success }
    case 'none':
      return { risk, days, text: null, tone: T.neutral }
    case 'overdue': {
      const n = Math.abs(days as number)
      const text = n === 1 ? 'متأخرة منذ أمس'
        : n === 2 ? 'متأخرة منذ يومين'
        : `متأخرة منذ ${n} أيام`
      return { risk, days, text, tone: T.danger }
    }
    case 'today':
      return { risk, days, text: 'تستحق اليوم', tone: T.gold }
    case 'soon':
      return days === 1
        ? { risk, days, text: 'تستحق غداً', tone: T.gold }
        : { risk, days, text: 'بعد يومين', tone: T.warning }
    default:
      return { risk, days, text: `بعد ${days} أيام`, tone: T.info }
  }
}
