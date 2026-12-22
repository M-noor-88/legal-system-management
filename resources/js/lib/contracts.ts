import type { ContractStatus, ContractType, InstallmentStatus } from '@/types/enums'

/** Saudi VAT rate (ZATCA). Mirrors FeeContractService::VAT_RATE on the backend. */
export const VAT_RATE = 0.15

export interface ScheduleRow {
  number: number
  net:    number
  tax:    number
  total:  number
}

export interface Schedule {
  rows:       ScheduleRow[]
  netTotal:   number
  taxTotal:   number
  grandTotal: number
}

/**
 * Live installment-schedule calculator for the contract form preview.
 * This is a 1:1 mirror of FeeContractService::buildSchedule() in PHP so the
 * preview the accountant sees matches exactly what the server will persist.
 */
export function computeSchedule(amount: number, taxInclusive: boolean, count: number): Schedule {
  const n = Math.max(1, Math.floor(count || 1))
  const safeAmount = Number.isFinite(amount) && amount > 0 ? amount : 0

  // Integer halalas throughout — the parts reconcile to the whole exactly.
  const halalas = Math.round(safeAmount * 100)
  const base = Math.floor(halalas / n)
  const shares = Array.from({ length: n }, (_, i) => (i === n - 1 ? halalas - base * (n - 1) : base))

  if (taxInclusive) reachableTotals(shares)

  const rows: ScheduleRow[] = shares.map((share, i) => {
    const net = taxInclusive ? netFor(share) ?? Math.floor((share * 100 + 57) / 115) : share
    const tax = taxInclusive ? share - net : vatOn(net)
    return { number: i + 1, net: net / 100, tax: tax / 100, total: (net + tax) / 100 }
  })

  const sum = (pick: (r: ScheduleRow) => number) => Math.round(rows.reduce((s, r) => s + Math.round(pick(r) * 100), 0)) / 100

  return {
    rows,
    netTotal:   sum((r) => r.net),
    taxTotal:   sum((r) => r.tax),
    grandTotal: sum((r) => r.total),
  }
}

/** VAT on a net amount in halalas, rounded half-up (mirrors FeeContractService::vatOn). */
const vatOn = (net: number): number => Math.floor((net * 15 + 50) / 100)

/** The net (halalas) whose total with VAT is exactly `total`, or null. */
function netFor(total: number): number | null {
  const guess = Math.floor((total * 100 + 57) / 115)
  for (const net of [guess, guess - 1, guess + 1]) {
    if (net >= 0 && net + vatOn(net) === total) return net
  }
  return null
}

/** Move a halala between neighbours so every row total decomposes exactly (mirrors the PHP). */
function reachableTotals(totals: number[]): void {
  const last = totals.length - 1
  for (let i = 0; i < last; i++) {
    if (netFor(totals[i]) === null) { totals[i]--; totals[i + 1]++ }
  }
  if (last > 0 && netFor(totals[last]) === null) {
    const delta = netFor(totals[last - 1] + 1) !== null ? 1 : -1
    totals[last - 1] += delta
    totals[last] -= delta
  }
}

/** Format a money value (string from the API or number) as `75,000.00`. */
export function formatMoney(value: number | string): string {
  const n = typeof value === 'string' ? parseFloat(value) : value
  if (!Number.isFinite(n)) return '0.00'
  return n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

export const CONTRACT_TYPE_LABELS: Record<ContractType, string> = {
  fixed:      'مبلغ مقطوع',
  percentage: 'نسبة من المحكوم به',
  hourly:     'بالساعة',
  mixed:      'مختلط',
}

export const CONTRACT_STATUS_LABELS: Record<ContractStatus, string> = {
  pending_approval: 'بانتظار موافقة العميل',
  active:           'ساري',
  rejected:         'مرفوض',
  completed:        'مكتمل',
  cancelled:        'ملغى',
}

export const CONTRACT_STATUS_COLORS: Record<ContractStatus, string> = {
  pending_approval: 'bg-amber-50 text-amber-700 border-amber-200',
  active:           'bg-emerald-50 text-emerald-700 border-emerald-200',
  rejected:         'bg-rose-50 text-rose-700 border-rose-200',
  completed:        'bg-blue-50 text-blue-700 border-blue-200',
  cancelled:        'bg-slate-100 text-slate-500 border-slate-200',
}

export const INSTALLMENT_STATUS_LABELS: Record<InstallmentStatus, string> = {
  pending:  'معلّقة',
  invoiced: 'صدرت فاتورتها',
  paid:     'مدفوعة',
}

export const INSTALLMENT_STATUS_COLORS: Record<InstallmentStatus, string> = {
  pending:  'bg-slate-100 text-slate-600',
  invoiced: 'bg-amber-50 text-amber-700',
  paid:     'bg-emerald-50 text-emerald-700',
}
