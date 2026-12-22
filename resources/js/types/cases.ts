/**
 * Payloads of the cases pages, as CaseDocket, CaseFile and CaseFormOptions
 * shape them. Dates are `YYYY-MM-DD`, times `HH:mm`, both already in office
 * time; `days` is the signed distance from today (negative = past). Instants
 * (a note, a log entry) are ISO strings.
 */

import type { Moment } from './clients'
import type { PartyLite } from '@/Components/record/PartiesLine'

/* ── /cases ───────────────────────────────────────────────────────────── */

export type CaseLens = 'active' | 'closed' | 'all' | 'suspended'
export type CaseQuick = 'minutes' | 'week' | 'nosched' | 'advisory'
export type CaseSort = 'priority' | 'recent' | 'number'

export interface CaseRow {
  id: string
  number: string
  subject: string
  type: string
  client_role: string
  status: string
  outcome: string | null
  closingNote: string | null
  filed: string | null
  closed: string | null
  client: { id: string; name: string; type: 'company' | 'individual' } | null
  lawyer: { id: string; name: string } | null
  /** «المحكمة العامة · الرياض» */
  court: string | null
  division: string | null
  parties: PartyLite[]
  /** Born from an advisory request (always false without the module). */
  origin: boolean
  /** null — the viewer holds no `hearings.view`. */
  hearings: {
    next: (Moment & { id: string; type: string }) | null
    /** The OLDEST sitting still waiting for its minutes. */
    missed: (Moment & { id: string; count: number; can: { addMinutes: boolean } }) | null
    last: { id: string; date: string; result: string | null; decision: string | null; nextAction: string | null } | null
  } | null
  can: { update: boolean }
}

export interface CaseFilters {
  status: CaseLens
  search: string | null
  type: string | null
  lawyer_id: string | null
  court_id: number | null
  client_id: string | null
  quick: CaseQuick | null
  mine: '1' | null
  sort: CaseSort
  per_page: number
  [key: string]: string | number | null
}

export interface CaseDocketSummary {
  total: number
  active: number
  /** The viewer's case scope is `own` — the sentence reads «مُسندة إليك». */
  own: boolean
  next: (Moment & { caseId: string; number: string }) | null
  /** Sittings past without minutes; null without `hearings.view`. */
  missed: number | null
}

/* ── /cases/{id} ──────────────────────────────────────────────────────── */

export interface CaseIdentity {
  id: string
  number: string
  subject: string
  type: string
  client_role: string
  status: string
  outcome: string | null
  open: boolean
  filed: string | null
  closed: string | null
  closingNote: string | null
  najizNumber: string | null
  najizUrl: string | null
  description: string | null
  court: string | null
  division: string | null
  lawyer: { id: string; name: string } | null
  client: {
    id: string
    name: string
    type: 'company' | 'individual'
    phone: string | null
    authorized_person: string | null
    canView: boolean
  } | null
  otherCases: { total: number; items: { id: string; number: string; subject: string; status: string }[] }
  /** The advisory request this case was converted from — null without the module. */
  origin: { id: string; number: string; subject: string; canView: boolean } | null
  /** Who opened the file, from the audit trail. */
  openedBy: string | null
}

export interface CaseAbilities {
  update: boolean
  close: boolean
  addParty: boolean
  addNote: boolean
  manageTeam: boolean
  uploadDocument: boolean
  toggleShare: boolean
  addHearing: boolean
  addTask: boolean
  registerReceipt: boolean
  viewCasesList: boolean
}

export interface CaseFileSummary {
  /** `YYYY-MM-DD HH:mm`, office time — every hearing is judged against it. */
  now: string
  access: { hearings: boolean; tasks: boolean; documents: boolean; finance: boolean }
  counts: {
    hearings: number | null
    tasks: { open: number; done: number } | null
    parties: number
    documents: number | null
    notes: number
    team: number
  }
}

export interface CaseHearing {
  id: string
  date: string
  time: string
  days: number
  type: string
  status: string
  /** Days before the sitting the reminder goes out (0 = none). */
  reminder: number
  court: string | null
  division: string | null
  lawyer: string | null
  minutes: {
    result: string | null
    attendance: string | null
    proceedings: string | null
    decision: string | null
    nextAction: string | null
  } | null
  can: { view: boolean; addMinutes: boolean }
}

export interface CaseTask {
  id: string
  title: string
  status: string
  priority: string
  due: string
  days: number
  reminder: number
  assignee: string | null
  can: { view: boolean; complete: boolean }
}

export interface CasePartyRow {
  id: string
  name: string
  role: string
  type: string
  phone: string | null
  lawyer_name: string | null
  notes: string | null
  /** Our own client's row — edited here, never deleted from here. */
  isClient: boolean
}

export interface CaseDocumentRow {
  id: string
  name: string
  /** The file extension — `pdf`, `docx`… */
  type: string | null
  size: number | null
  shared: boolean
  clientUpload: boolean
  uploader: string | null
  date: string | null
  can: { delete: boolean }
}

export interface CaseNoteRow {
  id: string
  content: string
  author: { id: string; name: string } | null
  at: string | null
  date: string | null
  can: { delete: boolean }
}

export interface CaseTeamRow {
  id: string
  user: { id: string; name: string } | null
  role: string | null
  since: string | null
}

export interface CaseFees {
  contracts: {
    id: string
    number: string
    type: string
    total: number
    installments: number
    collected: number
    remaining: number
    status: string
  }[]
  overdue: { id: string; number: string; due: string; days: number; remaining: number }[]
}

export interface CaseLogEntry {
  id: string
  event: 'created' | 'updated' | 'closed' | 'deleted' | string
  causer: string | null
  at: string | null
  outcome: string | null
  /** The labels of the fields an edit changed. */
  fields: string[]
}

/* ── /cases/create · /cases/{id}/edit ────────────────────────────────── */

export interface ClientOption {
  id: string
  name: string
  type: 'company' | 'individual'
  city: string | null
  reg: string | null
  phone: string | null
  status: string
  /** null — the viewer sees no cases to count. */
  activeCases: number | null
}

export interface CourtOption {
  id: number
  name: string
  city: string | null
}

export interface LawyerOption {
  id: string
  name: string
  /** Office-wide workload — null for a viewer whose own scope is not office-wide. */
  activeCases: number | null
  weekHearings: number | null
}
