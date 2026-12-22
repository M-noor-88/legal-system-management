import { Link } from '@inertiajs/react'
import { BarChart3, Banknote, ListChecks, TriangleAlert, Wallet } from 'lucide-react'
import { usePermissions } from '@/lib/permissions'
import { formatAmount, formatCount, formatDayShort } from '@/lib/format'
import { Card, CardHead, EmptyBlock, MoreLink, TONE } from './kit'
import type { Finance } from './types'

/**
 * Count + share, isolated LTR with a separator. The previous legend set the two
 * numbers side by side inside Arabic text, where they merged into one run:
 * «3» and «25%» rendered as «325%».
 */
function Share({ value, total }: { value: number; total: number }) {
  const pct = total > 0 ? Math.round((value / total) * 100) : 0
  return (
    <span dir="ltr" className="whitespace-nowrap font-bold tabular-nums text-ink">
      {formatCount(value)} <small className="font-semibold text-subtle">· {pct}%</small>
    </span>
  )
}

export function CaseTypesCard({ types }: { types: { label: string; value: number }[] }) {
  const total = types.reduce((n, t) => n + t.value, 0)
  const max = Math.max(1, ...types.map((t) => t.value))

  return (
    <Card weight="soft" labelledBy="dash-types">
      <CardHead id="dash-types" icon={<BarChart3 className="size-4" />} title="القضايا حسب النوع">
        {total > 0 && <span className="text-[12px] text-subtle">الإجمالي <span dir="ltr" className="tabular-nums">{formatCount(total)}</span></span>}
      </CardHead>
      {total === 0 ? (
        <EmptyBlock icon={<BarChart3 className="size-5" />} title="لا قضايا بعد">يظهر توزيع القضايا حسب النوع بعد فتح أول قضية.</EmptyBlock>
      ) : (
        <ul className="grid gap-2.5 px-4 pb-4 pt-3">
          {types.map((t) => (
            <li key={t.label} className="grid grid-cols-[96px_minmax(0,1fr)_72px] items-center gap-2.5 text-[12.5px]">
              <span className="truncate text-ink-2">{t.label}</span>
              <span aria-hidden="true" className="h-2 overflow-hidden rounded bg-line-2">
                <span className="block h-full rounded bg-navy-700" style={{ width: `${(t.value / max) * 100}%` }} />
              </span>
              <span className="text-end"><Share value={t.value} total={total} /></span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

const PRIORITY_COLOR: Record<string, string> = { high: '#bf3b3b', medium: '#d9a520', low: '#94a0b4' }

export function PriorityCard({ data, own }: { data: { items: { key: string; label: string; value: number }[]; overdue: number }; own: boolean }) {
  const { can } = usePermissions()
  const total = data.items.reduce((n, t) => n + t.value, 0)

  return (
    <Card weight="soft" labelledBy="dash-priority">
      <CardHead id="dash-priority" icon={<ListChecks className="size-4" />} title={own ? 'مهامي حسب الأولوية' : 'المهام المفتوحة حسب الأولوية'} />
      {total === 0 ? (
        <EmptyBlock icon={<ListChecks className="size-5" />} title="لا مهام مفتوحة">تظهر هنا المهام حسب أولويتها فور إنشائها.</EmptyBlock>
      ) : (
        <>
          <div role="img" aria-label={data.items.map((i) => `${i.label} ${i.value}`).join('، ')} className="mx-4 mb-1 mt-4 flex h-2.5 gap-0.5 overflow-hidden rounded-md">
            {data.items.map((i) => i.value > 0 && <span key={i.key} style={{ flex: i.value, background: PRIORITY_COLOR[i.key] ?? '#94a0b4' }} />)}
          </div>
          <ul className="grid gap-2.5 px-4 pb-3 pt-2">
            {data.items.map((i) => (
              <li key={i.key} className="grid grid-cols-[96px_minmax(0,1fr)_72px] items-center gap-2.5 text-[12.5px]">
                <span className="text-ink-2">{i.label}</span>
                <span aria-hidden="true" className="h-2 overflow-hidden rounded bg-line-2">
                  <span className="block h-full rounded" style={{ width: `${(i.value / total) * 100}%`, background: PRIORITY_COLOR[i.key] ?? '#94a0b4' }} />
                </span>
                <span className="text-end"><Share value={i.value} total={total} /></span>
              </li>
            ))}
          </ul>
          {data.overdue > 0 && (
            <p className="mt-auto flex items-center gap-1.5 border-t border-line-2 px-4 py-2.5 text-[12px] text-subtle">
              <TriangleAlert className="size-3.5 text-danger" aria-hidden="true" />
              منها <b dir="ltr" className="text-danger">{formatCount(data.overdue)}</b> متأخرة
              {can('tasks.viewAny') && <Link href="/tasks?due=overdue" className="ms-1 font-bold text-navy-700 hover:text-gold-700">عرض المتأخرة</Link>}
            </p>
          )}
        </>
      )}
    </Card>
  )
}

export function ReceiptsCard({ receipts }: { receipts: Finance['receipts'] }) {
  const { can } = usePermissions()

  return (
    <Card weight="soft" labelledBy="dash-receipts">
      <CardHead id="dash-receipts" tone="success" icon={<Banknote className="size-4" />} title="آخر المقبوضات">
        {can('finance.invoices.viewAny') && <MoreLink href="/finance/receipts">السندات</MoreLink>}
      </CardHead>
      {receipts.length === 0 ? (
        <EmptyBlock icon={<Banknote className="size-5" />} title="لم تُسجَّل سندات بعد">يظهر هنا آخر ما قُبض من العملاء.</EmptyBlock>
      ) : (
        <ul className="divide-y divide-line-2 py-1">
          {receipts.map((r) => (
            <li key={r.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2.5 px-4 py-2">
              <span aria-hidden="true" className={`grid size-7 place-items-center rounded-lg ${TONE.success}`}><Wallet className="size-[15px]" /></span>
              <div className="min-w-0">
                <Link href={`/finance/receipts/${r.id}`} className="block truncate rounded text-[13px] font-semibold text-ink underline-offset-[3px] hover:text-navy-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-500/70">
                  {r.client ?? '—'}
                </Link>
                <span className="block truncate text-[12px] text-subtle">
                  <span dir="ltr" className="font-mono">{r.number}</span> · {r.method}{r.paidAt ? ` · ${formatDayShort(r.paidAt)}` : ''}
                </span>
              </div>
              <span dir="ltr" className="text-[13.5px] font-extrabold tabular-nums text-ink">{formatAmount(r.amount)}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
