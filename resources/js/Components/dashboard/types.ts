/**
 * The dashboard's props — the contract of App\Domain\Dashboard\Services\DashboardService.
 * A section the user may not see arrives as `null` (absent, never zero).
 * Calendar values are `YYYY-MM-DD`, times `HH:mm`, both at the office timezone.
 */

export type Tone = 'success' | 'warning' | 'danger' | 'info' | 'neutral'
export type Scope = 'all' | 'own'

export interface DashboardAccess {
  cases: Scope | null
  hearings: Scope | null
  tasks: Scope | null
  finance: boolean
  requests: Scope | null
  obligations: Scope | null
  contracts: Scope | null
  assign: boolean
  approve: boolean
}

export interface Kpis {
  cases: { active: number; total: number; closed: number } | null
  hearings: { next7: number; nearest: { date: string; time: string } | null } | null
  tasks: { open: number; overdue: number; dueToday: number } | null
  revenue: { month: number; previous: number; changePct: number | null; monthKey: string; previousKey: string } | null
  receivables: { outstanding: number; overdueAmount: number; overdueCount: number } | null
  requests: { open: number; underReview: number; pendingClient: number; unassigned: number | null } | null
}

export interface AttentionItem {
  key: string
  group: 'lit' | 'fin' | 'adv'
  tone: 'danger' | 'warning'
  icon: 'gavel' | 'receipt' | 'clipboard-list' | 'briefcase' | 'shield-check' | 'file-check' | 'calendar-clock'
  kind: string
  count: number
  code: string | null
  title: string
  date: string | null
  time: string | null
  days: number | null
  amount?: number
  meta: string[]
  href: string
  action: { label: string; href: string }
  moreHref: string | null
}

export interface StatusPill { label: string; tone: Tone }

export interface DocketHearing {
  id: string
  time: string
  type: string
  caseNo: string | null
  title: string
  court: string | null
  division: string | null
  lawyer: string | null
  status: StatusPill
}

export interface DocketTask {
  id: string
  title: string
  caseNo: string | null
  assignee: string | null
  priority: string
  status: StatusPill
}

export interface DocketDay {
  date: string
  hearings: DocketHearing[]
  tasks: DocketTask[]
}

export interface Docket {
  weekStart: string
  weekEnd: string
  days: DocketDay[]
}

export interface RecentCase {
  id: string
  caseNumber: string
  subject: string
  client: string | null
  type: string
  court: string | null
  lawyer: string | null
  filedAt: string | null
  status: { value: string; label: string }
  sourceRequest: string | null
}

export interface Finance {
  months: { key: string; collected: number; invoiced: number }[]
  collected: number
  invoiced: number
  sixMonths: number
  aging: { total: number; notDue: number; d1_30: number; d31_60: number; d61_90: number; d90Plus: number }
  topBalances: {
    clientId: string
    client: string
    balance: number
    invoices: number
    invoiceId: string
    invoiceNumber: string
    status: string | null
    dueDays: number
  }[]
  receipts: {
    id: string
    invoiceId: string
    number: string
    client: string | null
    amount: number
    method: string
    paidAt: string | null
  }[]
}

export interface Advisory {
  pipeline: Record<'new' | 'in_progress' | 'under_review' | 'pending_client', number> | null
  unassigned: number | null
  obligations30: number | null
  contracts60: number | null
  upcoming: {
    kind: 'obligation' | 'contract_end' | 'contract_expired'
    title: string
    client: string | null
    date: string
    days: number
    href: string
  }[]
}

export interface TeamRow {
  userId: string
  name: string
  activeCases: number
  hearings7: number | null
  openTasks: number
  overdueTasks: number
}

export interface Onboarding {
  steps: { key: 'office' | 'users' | 'clients' | 'cases' | 'invoices'; done: boolean; href: string | null }[]
}

export interface DashboardData {
  today: string
  generatedAt: string
  firstName: string
  access: DashboardAccess
  kpis: Kpis
  attention: AttentionItem[]
  docket: Docket | null
  recentCases: RecentCase[] | null
  caseTypes: { label: string; value: number }[] | null
  tasksByPriority: { items: { key: string; label: string; value: number }[]; overdue: number } | null
  finance: Finance | null
  advisory: Advisory | null
  team: TeamRow[] | null
  onboarding: Onboarding | null
}
