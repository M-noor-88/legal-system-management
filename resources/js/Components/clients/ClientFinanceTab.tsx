import { Link } from '@inertiajs/react'
import { FilePenLine, Plus, Receipt } from 'lucide-react'
import { Card, CardHead, EmptyBlock, Pill } from '@/Components/dashboard/kit'
import { LIST_TABLE, LIST_TBODY, LIST_TD, LIST_TD_DANGER, LIST_TH, LIST_THEAD, LIST_TR_DANGER } from '@/Components/list/tableStyles'
import { btn } from '@/Components/ui/buttonStyles'
import { useLookup } from '@/lib/lookups'
import { contractStatus, invoiceStatus } from '@/lib/statuses'
import { countNoun, formatAmount, formatDay, formatDayShort, lateBy, relativeDays } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { ClientFinanceTab as FinanceData, InvoiceRow } from '@/types/clients'

const INSTALLMENTS = { one: 'دفعة واحدة', two: 'دفعتان', few: 'دفعات', many: 'دفعة' }

/** A static row — the finance tables have no row link; their numbers are links. */
const ROW = 'max-[760px]:block max-[760px]:border-b max-[760px]:border-line-2 max-[760px]:px-3.5 max-[760px]:py-3 max-[760px]:last:border-b-0'

function Code({ href, children }: { href: string; children: string }) {
  return (
    <Link href={href} dir="ltr" className="inline-block whitespace-nowrap rounded-[5px] border border-line bg-navy-25 px-1.5 font-mono text-[11.5px] font-semibold leading-[18px] text-navy-800 hover:border-gold-500 hover:bg-gold-50 hover:text-gold-700">
      {children}
    </Link>
  )
}

function Meter({ value, max }: { value: number; max: number }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0
  return (
    <div role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="نسبة التحصيل" className="h-1.5 overflow-hidden rounded bg-line-2">
      <span className="block h-full rounded bg-success" style={{ width: `${pct}%` }} />
    </div>
  )
}

/** «الاستحقاق»: when it was paid, or when it falls due and how late it is. */
function dueCell(i: InvoiceRow) {
  if (i.remaining <= 0 && i.paidAt) return <span className="text-subtle">سُدّدت {formatDayShort(i.paidAt)}</span>
  if (!i.due) return <span className="text-subtle">—</span>
  if (i.status === 'overdue' && i.dueDays !== null) {
    return <span className="font-bold text-danger">{formatDayShort(i.due)} · {lateBy(i.dueDays)}</span>
  }
  return <>{formatDayShort(i.due)}{i.dueDays !== null && i.remaining > 0 && <> · {relativeDays(i.dueDays)}</>}</>
}

/** The client's fee contracts and invoices — finance at scope `all` only. */
export function ClientFinanceTab({ data, clientId, canCreateContract, canRegisterReceipt }: {
  data: FinanceData
  /** Pre-selects this client on «عقد جديد» (the contract form reads `?client_id=`). */
  clientId?: string
  canCreateContract: boolean
  canRegisterReceipt: boolean
}) {
  const types = useLookup('contract_type')

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <Card weight="soft" labelledBy="cf-contracts">
        <CardHead id="cf-contracts" icon={<FilePenLine className="size-4" />} title="عقود الأتعاب">
          {canCreateContract && (
            <Link href={clientId ? `/finance/contracts/create?client_id=${clientId}` : '/finance/contracts/create'} className={btn('ghost', 'sm')}>
              <Plus aria-hidden="true" />عقد جديد
            </Link>
          )}
        </CardHead>
        {data.contracts.length === 0 ? (
          <EmptyBlock icon={<FilePenLine className="size-5" />} title="لا عقود أتعاب لهذا العميل" />
        ) : (
          <div className="overflow-x-auto max-[760px]:overflow-visible">
            <table className={LIST_TABLE}>
              <thead className={LIST_THEAD}>
                <tr>
                  {['العقد', 'القضية', 'النوع', 'القيمة', 'التحصيل', 'الحالة'].map((h) => <th key={h} scope="col" className={LIST_TH}>{h}</th>)}
                </tr>
              </thead>
              <tbody className={LIST_TBODY}>
                {data.contracts.map((f) => {
                  const status = contractStatus(f.status)
                  return (
                    <tr key={f.id} className={ROW}>
                      <td data-l="العقد" className={LIST_TD}><Code href={`/finance/contracts/${f.id}`}>{f.number}</Code></td>
                      <td data-l="القضية" className={LIST_TD}>
                        {f.case ? (
                          <span className="flex min-w-0 items-center gap-1.5">
                            <span dir="ltr" className="shrink-0 font-mono text-[11.5px] font-semibold text-navy-800">{f.case.number}</span>
                            <span className="max-w-[220px] truncate">{f.case.subject}</span>
                          </span>
                        ) : <span className="text-subtle">—</span>}
                      </td>
                      <td data-l="النوع" className={cn(LIST_TD, 'whitespace-nowrap')}>{types.label(f.type)} · {countNoun(f.installments, INSTALLMENTS)}</td>
                      <td data-l="القيمة" className={cn(LIST_TD, 'whitespace-nowrap')}>
                        <span dir="ltr" className="font-extrabold tabular-nums text-ink">{formatAmount(f.total)}</span>
                        <span className="block text-[12px] text-subtle">
                          {f.taxInclusive ? 'شاملة الضريبة' : <><span dir="ltr">{formatAmount(f.amount)}</span> + الضريبة</>}
                        </span>
                      </td>
                      <td data-l="التحصيل" className={cn(LIST_TD, 'min-w-[150px]')}>
                        <Meter value={f.collected} max={f.total} />
                        <span className="mt-1 block text-[12px] text-subtle">
                          سُدّدت <span dir="ltr">{f.paid}</span> من <span dir="ltr">{f.installments}</span> · <span dir="ltr" className="tabular-nums">{formatAmount(f.collected)}</span>
                        </span>
                      </td>
                      <td data-l="الحالة" className={LIST_TD}><Pill tone={status.tone}>{status.label}</Pill></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card weight="soft" labelledBy="cf-invoices">
        <CardHead id="cf-invoices" icon={<Receipt className="size-4" />} title="الفواتير" />
        {data.invoices.length === 0 ? (
          <EmptyBlock icon={<Receipt className="size-5" />} title="لا فواتير لهذا العميل" />
        ) : (
          <div className="overflow-x-auto max-[760px]:overflow-visible">
            <table className={LIST_TABLE}>
              <thead className={LIST_THEAD}>
                <tr>
                  {['الفاتورة', 'البيان', 'تاريخ الإصدار', 'الاستحقاق', 'المبلغ', 'الحالة'].map((h) => <th key={h} scope="col" className={LIST_TH}>{h}</th>)}
                  <th scope="col" className={LIST_TH}><span className="sr-only">إجراءات</span></th>
                </tr>
              </thead>
              <tbody className={LIST_TBODY}>
                {data.invoices.map((i) => {
                  const status = invoiceStatus(i.status)
                  const late = i.status === 'overdue'
                  const td = cn(LIST_TD, late && LIST_TD_DANGER)
                  return (
                    <tr key={i.id} className={cn(ROW, late && LIST_TR_DANGER)}>
                      <td data-l="الفاتورة" className={td}><Code href={`/finance/invoices/${i.id}`}>{i.number}</Code></td>
                      <td data-l="البيان" className={td}>{i.label ?? <span className="text-subtle">—</span>}</td>
                      <td data-l="تاريخ الإصدار" className={cn(td, 'whitespace-nowrap')}>{formatDay(i.issued)}</td>
                      <td data-l="الاستحقاق" className={cn(td, 'whitespace-nowrap')}>{dueCell(i)}</td>
                      <td data-l="المبلغ" className={td}>
                        <span dir="ltr" className="font-extrabold tabular-nums text-ink">{formatAmount(i.total)}</span>
                        {i.remaining > 0 && i.remaining < i.total && (
                          <span className="block text-[12px] text-subtle">متبقٍّ <span dir="ltr" className="tabular-nums">{formatAmount(i.remaining)}</span></span>
                        )}
                      </td>
                      <td data-l="الحالة" className={td}><Pill tone={status.tone}>{status.label}</Pill></td>
                      <td className={td}>
                        {canRegisterReceipt && i.remaining > 0 && i.status !== 'draft' && (
                          <div className="flex justify-end max-[760px]:justify-start">
                            <Link href={`/finance/invoices/${i.id}?receipt=1`} className={btn('ghost', 'sm')}>تسجيل سند</Link>
                          </div>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  )
}
