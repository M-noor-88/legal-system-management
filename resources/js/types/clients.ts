/**
 * Payloads of the clients pages, as ClientDirectory and ClientFile shape them.
 * Dates are `YYYY-MM-DD`, times `HH:mm`, both already in office time; `days`
 * is the signed distance from today (negative = past).
 */

export interface Moment {
  date: string
  time: string
  days: number
}

/* ── /clients ─────────────────────────────────────────────────────────── */

export interface ClientRow {
  id: string
  type: 'company' | 'individual'
  /** A company's trade name, a person's name. */
  name: string
  authorized_person: string | null
  city: string
  phone: string
  email: string
  status: string
  /** Both gates: an account AND a status that admits it. */
  portal: boolean
  since: string | null
  /** null — the viewer holds no `cases.view`. */
  cases: { active: number; closed: number; outcome: string | null } | null
  /** null — the viewer holds no `hearings.view`. */
  hearings: { next: Moment | null; missed: number } | null
  /** The key is ABSENT without office-wide finance; null = nothing owed. */
  balance?: {
    total: number
    overdue: number
    overdueDays: number | null
    nextDueDays: number | null
    partial: boolean
  } | null
  can: { legalFile: boolean }
}

export interface ClientFilters {
  search: string | null
  type: 'company' | 'individual' | null
  status: string | null
  city: string | null
  quick: string | null
  sort: string
  per_page: number
  [key: string]: string | number | null
}

export interface ClientDirectorySummary {
  total: number
  companies: number
  individuals: number
  withActive: number | null
  /** Absent without office-wide finance. */
  finance?: { outstanding: number; clients: number; overdue: number }
}

/* ── /clients/{id} ────────────────────────────────────────────────────── */

export interface ClientIdentity {
  id: string
  type: 'company' | 'individual'
  name: string
  contact_name: string | null
  authorized_person: string | null
  national_id: string | null
  commercial_reg: string | null
  tax_number: string | null
  phone: string
  email: string
  city: string
  status: string
  portal_account: boolean
  portal: boolean
  since: string | null
  notes: string | null
}

export interface PartyRef {
  name: string
  role: string
}

export interface CaseHead {
  id: string
  number: string
  subject: string
  type: string
  client_role: string
  status: string
  court: string | null
  division: string | null
  lawyer: string | null
  parties: PartyRef[]
}

export interface OpenCase extends CaseHead {
  last: { id: string; date: string; result: string | null; decision: string | null } | null
  nextAction: string | null
  task: { id: string; title: string; status: string; date: string } | null
  next: { id: string; date: string; time: string; type: string; days: number } | null
  missed: { id: string; date: string; time: string } | null
}

export interface CaseListRow extends CaseHead {
  open: boolean
  outcome: string | null
  next: Moment | null
  missed: Moment | null
}

export type AttentionEntry =
  | {
      kind: 'hearing'
      id: string
      case: { id: string; number: string | null; subject: string | null }
      date: string
      time: string
      days: number
      court: string | null
      lawyer: string | null
      can: { view: boolean; addMinutes: boolean }
    }
  | {
      kind: 'invoice'
      id: string
      number: string
      label: string | null
      amount: number
      date: string
      days: number
    }

export type UpcomingEntry =
  | { kind: 'hearing'; id: string; date: string; time: string; title: string | null; code: string | null; type: string; court: string | null; person: string | null; href: string }
  | { kind: 'task'; id: string; date: string; time: null; title: string; code: string | null; person: string | null; priority: string; status: string; href: string }
  | { kind: 'invoice'; id: string; date: string; time: null; title: string | null; code: string; amount: number; issued: string; status: string; href: string }

export interface ClientMoney {
  contracted: number
  collected: number
  remaining: number
  contracts: number
  overdue: number
  balance: number
}

export interface ClientFileSummary {
  /** `YYYY-MM-DD HH:mm`, office time — what «بانتظار المحضر» is judged against. */
  now: string
  counts: {
    cases: { open: number; closed: number; total: number } | null
    overdue: number | null
  }
  attention: AttentionEntry[]
  openCases: OpenCase[] | null
  upcoming: UpcomingEntry[]
  access: { cases: boolean; hearings: boolean; tasks: boolean }
  /** Absent without office-wide finance. */
  money?: ClientMoney
}

export interface ClientAbilities {
  update: boolean
  createCase: boolean
  createHearing: boolean
  createInvoice: boolean
  createContract: boolean
  registerReceipt: boolean
  viewCasesList: boolean
  manageSessions: boolean
  legalFile: boolean
  legalRequests: boolean
}

export interface FeeContractRow {
  id: string
  number: string
  case: { id: string; number: string; subject: string } | null
  type: string
  amount: number
  taxInclusive: boolean
  total: number
  installments: number
  paid: number
  collected: number
  status: string
}

export interface InvoiceRow {
  id: string
  number: string
  label: string | null
  issued: string | null
  due: string | null
  dueDays: number | null
  paidAt: string | null
  total: number
  remaining: number
  status: string
}

export interface ClientFinanceTab {
  contracts: FeeContractRow[]
  invoices: InvoiceRow[]
}
