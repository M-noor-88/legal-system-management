import { daysAfterPreposition, type NounForms } from '@/lib/format'
import type { CaseDocumentRow, CaseHearing, CaseNoteRow, CaseTask } from '@/types/cases'

/**
 * Small, shared vocabulary of the cases screens — the list, the file and the
 * form say these the same way.
 */

export const CASES: NounForms = { one: 'قضية واحدة', two: 'قضيتان', few: 'قضايا', many: 'قضية' }
export const CASES_GEN: NounForms = { one: 'قضية واحدة', two: 'قضيتين', few: 'قضايا', many: 'قضية' }
export const ACTIVE_CASES: NounForms = { one: 'قضية نشطة واحدة', two: 'قضيتان نشطتان', few: 'قضايا نشطة', many: 'قضية نشطة' }
export const HEARINGS: NounForms = { one: 'جلسة واحدة', two: 'جلستان', few: 'جلسات', many: 'جلسة' }

/**
 * The party role of whoever stands against our client — mirrors
 * `ClientRole::opposingPartyRole()`: a third-party intervener faces the plaintiff.
 */
export function opposingRole(clientRole: string): 'plaintiff' | 'defendant' {
  return clientRole === 'plaintiff' ? 'defendant' : 'plaintiff'
}

/**
 * «التذكير قبل يومين» — or «التذكير يوم الجلسة» for 0. The server reads 0 as
 * "remind on the day" (SendHearingReminderJob · reminders:hearings), never as
 * "off": the label must say what the pipeline actually does.
 */
export function reminderText(days: number): string {
  return days > 0 ? `التذكير قبل ${daysAfterPreposition(days)}` : 'التذكير يوم الجلسة'
}

/** Whole days from one `YYYY-MM-DD` to another. */
export function daysBetween(from: string, to: string): number {
  const a = Date.UTC(+from.slice(0, 4), +from.slice(5, 7) - 1, +from.slice(8, 10))
  const b = Date.UTC(+to.slice(0, 4), +to.slice(5, 7) - 1, +to.slice(8, 10))
  return Math.round((b - a) / 86_400_000)
}

/* ── Where the case stands ───────────────────────────────────────────── */

const at = (h: { date: string; time: string }) => `${h.date} ${h.time}`

export interface CaseStanding {
  /** The nearest scheduled sitting still ahead. */
  next: CaseHearing | null
  /** Scheduled sittings whose time has passed without minutes, oldest first. */
  missed: CaseHearing[]
  /** The last sitting held. */
  last: CaseHearing | null
  /** The last sitting at which judgment was pronounced. */
  judgment: CaseHearing | null
}

/**
 * Read the file's three questions off its hearings — what is next, what last
 * happened, what is overdue. `now` is the server's office time
 * (`YYYY-MM-DD HH:mm`), the same instant `hearingState()` judges against.
 */
export function caseStanding(hearings: CaseHearing[], now: string): CaseStanding {
  const byTime = [...hearings].sort((a, b) => at(a).localeCompare(at(b)))
  const scheduled = byTime.filter((h) => h.status === 'scheduled')
  const held = byTime.filter((h) => h.status === 'completed').reverse()

  return {
    next: scheduled.find((h) => at(h) >= now) ?? null,
    missed: scheduled.filter((h) => at(h) < now),
    last: held[0] ?? null,
    judgment: held.find((h) => h.minutes?.result === 'judgment_issued') ?? null,
  }
}

/** The open task that carries the case forward: the earliest due. */
export function nextTask(tasks: CaseTask[]): CaseTask | null {
  return [...tasks]
    .filter((t) => t.status !== 'completed')
    .sort((a, b) => a.due.localeCompare(b.due))[0] ?? null
}

/* ── The timeline ─────────────────────────────────────────────────────── */

export type TimelineEvent =
  | { kind: 'hearing'; key: string; at: string; hearing: CaseHearing }
  | { kind: 'task'; key: string; at: string; task: CaseTask }
  | { kind: 'note'; key: string; at: string; note: CaseNoteRow }
  | { kind: 'docs'; key: string; at: string; from: string; to: string; documents: CaseDocumentRow[] }
  | { kind: 'filed'; key: string; at: string; date: string }

/**
 * «مسار القضية», newest first: the sittings alone, or — `all` — every event
 * from the relations the page already holds (tasks, notes, documents), with no
 * request of its own. Documents uploaded on consecutive days read as one event;
 * the filing is always the last line, the file's birth.
 */
export function timelineEvents(src: {
  hearings?: CaseHearing[]
  tasks?: CaseTask[]
  notes?: CaseNoteRow[]
  documents?: CaseDocumentRow[]
  filed: string | null
}, all: boolean): TimelineEvent[] {
  const events: TimelineEvent[] = (src.hearings ?? []).map((h) => ({ kind: 'hearing', key: `h-${h.id}`, at: at(h), hearing: h }))

  if (all) {
    for (const t of src.tasks ?? []) events.push({ kind: 'task', key: `t-${t.id}`, at: `${t.due} 00:00`, task: t })
    for (const n of src.notes ?? []) if (n.date) events.push({ kind: 'note', key: `n-${n.id}`, at: `${n.date} 12:00`, note: n })

    const docs = [...(src.documents ?? [])].filter((d) => d.date).sort((a, b) => (a.date ?? '').localeCompare(b.date ?? ''))
    let run: CaseDocumentRow[] = []
    const flush = () => {
      if (run.length === 0) return
      const from = run[0].date as string
      const to = run[run.length - 1].date as string
      events.push({ kind: 'docs', key: `d-${run[0].id}`, at: `${to} 12:00`, from, to, documents: run })
      run = []
    }
    for (const d of docs) {
      if (run.length > 0 && daysBetween(run[run.length - 1].date as string, d.date as string) > 1) flush()
      run.push(d)
    }
    flush()
  }

  events.sort((a, b) => b.at.localeCompare(a.at))

  if (src.filed) events.push({ kind: 'filed', key: 'filed', at: `${src.filed} 00:00`, date: src.filed })

  return events
}
