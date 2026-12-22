/**
 * Payloads of the hearings pages, as HearingSchedule, HearingSheet and
 * HearingFormOptions shape them. Dates are `YYYY-MM-DD`, times `HH:mm`, both
 * already in office time; `days` is the signed distance from today (negative =
 * past). `now` is the server's office time, `YYYY-MM-DD HH:mm`.
 */

import type { Moment } from './clients'
import type { PartyLite } from '@/Components/record/PartiesLine'
import type { HearingPhase } from '@/lib/statuses'

export type { HearingPhase }

/* ── /hearings ────────────────────────────────────────────────────────── */

export type HearingTab = HearingPhase | 'all'
export type HearingView = 'list' | 'week' | 'month'

export interface HearingCaseLite {
  id: string
  number: string
  subject: string
  client_role: string
  /** Companies by their trade name. */
  client: string | null
  parties: PartyLite[]
}

export interface HearingRow extends Moment {
  id: string
  type: string
  status: string
  phase: HearingPhase
  /** No earlier sitting of the case that was not cancelled. */
  first: boolean
  case: HearingCaseLite | null
  /** «المحكمة العامة · الرياض» */
  court: string | null
  city: string | null
  division: string | null
  lawyer: { id: string; name: string } | null
  /** Upcoming sittings only. */
  reminder: { days: number; date: string | null; sent: boolean } | null
  result: { key: string; decision: string | null } | null
  can: { viewCase: boolean; update: boolean; cancel: boolean; addMinutes: boolean; editMinutes: boolean }
}

export interface HearingFilters {
  tab: HearingTab
  view: HearingView
  /** Any day of the week shown (normalised server-side to its Sunday). */
  week: string | null
  month: number | null
  year: number | null
  search: string | null
  type: string | null
  lawyer_id: string | null
  city: string | null
  from: string | null
  to: string | null
  mine: '1' | null
  per_page: number
  [key: string]: string | number | null
}

export interface CalendarWindow {
  view: 'week' | 'month'
  start: string
  end: string
  month: number | null
  year: number | null
  rows: HearingRow[]
}

export interface ScheduleSummary {
  own: boolean
  total: number
  /** Upcoming inside the horizon. */
  upcoming: number
  horizon: number
  missed: number
  today: { count: number; first: string | null }
  tomorrow: { count: number; first: string | null }
  next: (Moment & { city: string | null }) | null
}

export interface MissedBand {
  total: number
  items: (Moment & {
    id: string
    type: string
    case: { id: string; number: string; subject: string; canView: boolean } | null
    lawyer: string | null
    can: { addMinutes: boolean }
  })[]
}

/* ── /hearings/{id} ───────────────────────────────────────────────────── */

export interface HearingMinutesView {
  result: string | null
  attendance: string | null
  proceedings: string | null
  decision: string | null
  nextAction: string | null
}

export interface HearingIdentity extends Moment {
  id: string
  type: string
  status: string
  phase: HearingPhase
  notes: string | null
  court: { name: string; city: string | null; label: string } | null
  division: string | null
  lawyer: { id: string; name: string } | null
  reminder: { days: number; at: string | null; sent: string | null }
  minutes: (HearingMinutesView & { nextDate: string | null; nextTime: string | null; recorded: string | null }) | null
  case: (HearingCaseLite & {
    type: string
    open: boolean
    filed: string | null
    najiz: string | null
    canView: boolean
  }) | null
}

export interface HearingAbilities {
  update: boolean
  cancel: boolean
  addMinutes: boolean
  editMinutes: boolean
  createTask: boolean
}

export interface SeriesItem extends Moment {
  id: string
  type: string
  status: string
  phase: HearingPhase
  result: string | null
  current: boolean
}

export interface PreviousHearing extends Moment {
  id: string
  type: string
  minutes: HearingMinutesView | null
}

export interface NextHearing extends Moment {
  id: string
  type: string
  phase: HearingPhase
}

export interface HearingTask {
  id: string
  title: string
  status: string
  priority: string
  due: string
  days: number
  assignee: string | null
  can: { view: boolean; complete: boolean }
}

export interface HearingDocument {
  id: string
  name: string
  /** The file extension — `pdf`, `docx`… */
  type: string | null
  uploader: string | null
  date: string | null
}

/* ── /hearings/create · /hearings/{id}/edit ───────────────────────────── */

export interface HearingCaseOption {
  id: string
  number: string
  subject: string
  client: string | null
  clientType: 'company' | 'individual' | null
  client_role: string
  parties: PartyLite[]
  court_id: number | null
  division: string | null
  lawyer_id: string | null
  filed: string | null
  /** The last sitting that was not cancelled. */
  last: { id: string; date: string; time: string; phase: HearingPhase } | null
  /** The oldest sitting still waiting for its minutes. */
  missed: { id: string; date: string; time: string; can: { addMinutes: boolean } } | null
}

export interface DayLoadItem {
  id: string
  time: string
  number: string | null
  court: string | null
  city: string | null
}
