import { formatMoney, VAT_RATE } from '@/lib/contracts'
import type { InvoiceStatus, PaymentMethod } from '@/types/enums'

export { formatMoney, VAT_RATE }

const round2 = (value: number): number =>
  Math.round((value + Number.EPSILON) * 100) / 100

export interface InvoiceLineItem {
  description: string
  quantity:   string
  unit_price: string
}

export interface InvoiceTotals {
  subtotal: number
  tax:      number
  total:    number
}

/**
 * Live subtotal / VAT / total for the invoice form preview.
 * Mirrors InvoiceService::issue() on the backend so the accountant sees
 * exactly what will be persisted.
 */
export function computeInvoiceTotals(items: InvoiceLineItem[]): InvoiceTotals {
  const subtotal = round2(
    items.reduce((sum, item) => {
      const qty   = Number(item.quantity) || 0
      const price = Number(item.unit_price) || 0
      return sum + round2(qty * price)
    }, 0),
  )

  const tax   = round2(subtotal * VAT_RATE)
  const total = round2(subtotal + tax)

  return { subtotal, tax, total }
}

export const INVOICE_STATUS_LABELS: Record<InvoiceStatus, string> = {
  draft:          'مسودة',
  sent:           'مرسلة',
  partially_paid: 'مدفوعة جزئياً',
  paid:           'مدفوعة',
  overdue:        'متأخرة',
}

export const INVOICE_STATUS_COLORS: Record<InvoiceStatus, string> = {
  draft:          'bg-slate-100 text-slate-600 border-slate-200',
  sent:           'bg-[#e6f0fb] text-[#2f76c4] border-[#cfe1f6]',
  partially_paid: 'bg-amber-50 text-amber-700 border-amber-200',
  paid:           'bg-emerald-50 text-emerald-700 border-emerald-200',
  overdue:        'bg-rose-50 text-rose-700 border-rose-200',
}

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  bank_transfer: 'تحويل بنكي',
  mada:          'شبكة مدى',
  cash:          'نقداً',
  check:         'شيك بنكي',
}
