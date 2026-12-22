import { Link } from '@inertiajs/react'
import { Receipt, Wallet } from 'lucide-react'
import { usePermissions } from '@/lib/permissions'
import { formatAmount, monthName, lateBy, relativeDays } from '@/lib/format'
import { Card, CardHead, EmptyBlock, MoreLink, Riyal } from './kit'
import type { Finance } from './types'

/** `range` is isolated LTR on render — «1–30» must not reorder inside Arabic. */
const AGING = [
  { key: 'notDue',  range: null,    label: 'لم تستحق بعد',     color: '#6f9bd1' },
  { key: 'd1_30',   range: '1–30',  label: '1–30 يوماً',       color: '#d9a520' },
  { key: 'd31_60',  range: '31–60', label: '31–60 يوماً',      color: '#d9822b' },
  { key: 'd61_90',  range: '61–90', label: '61–90 يوماً',      color: '#c94f3b' },
  { key: 'd90Plus', range: null,    label: 'أكثر من 90 يوماً', color: '#9c2f2f' },
] as const

/** A round axis ceiling — 1, 2 or 5 × 10ⁿ above the largest bar. */
function niceMax(value: number): number {
  if (value <= 0) return 1000
  const exp = Math.pow(10, Math.floor(Math.log10(value)))
  for (const step of [1, 2, 2.5, 5, 10]) {
    if (step * exp >= value) return step * exp
  }
  return 10 * exp
}

/**
 * Six months of collected (navy) against invoiced (gold), oldest month on the
 * right as Arabic reads. Native `<title>` gives each month its exact figures;
 * the SVG summary is in `aria-label`.
 */
function MonthsChart({ months }: { months: Finance['months'] }) {
  const W = 520, H = 196, top = 18, bottom = 26, left = 6, right = 58
  const max = niceMax(Math.max(...months.map((m) => Math.max(m.collected, m.invoiced)), 0))
  const ih = H - top - bottom, iw = W - left - right
  const gw = iw / Math.max(months.length, 1)
  const bw = Math.min(17, (gw - 18) / 2)
  const y = (v: number) => top + ih - (v / max) * ih
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(max * f))
  const summary = months.map((m) => `${monthName(m.key)}: محصّل ${formatAmount(m.collected)}، مُفوتر ${formatAmount(m.invoiced)}`).join('؛ ')

  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`التحصيل والفوترة لآخر ستة أشهر — ${summary}`} className="block h-auto w-full" style={{ direction: 'ltr' }}>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={left} x2={W - right} y1={y(t)} y2={y(t)} stroke={t === 0 ? '#e3e8f0' : '#eef1f6'} />
          <text x={W - 4} y={y(t) + 4} textAnchor="end" fontSize="10" fill="#6b7486" fontFamily="Tajawal, sans-serif">
            {t.toLocaleString('en-US')}
          </text>
        </g>
      ))}
      {months.map((m, i) => {
        const gx = W - right - (i + 1) * gw
        const cx = gx + gw / 2
        const last = i === months.length - 1
        return (
          <g key={m.key} className="group">
            <title>{`${monthName(m.key)}: محصّل ${formatAmount(m.collected)} — مُفوتر ${formatAmount(m.invoiced)}`}</title>
            <rect x={gx + 2} y={top} width={gw - 4} height={ih} rx={6} className="fill-transparent group-hover:fill-navy-25" />
            <rect x={cx + 1} y={y(m.collected)} width={bw} height={Math.max(0, top + ih - y(m.collected))} rx={3} fill="#1e2f54" />
            <rect x={cx - bw - 1} y={y(m.invoiced)} width={bw} height={Math.max(0, top + ih - y(m.invoiced))} rx={3} fill="#f6edd2" stroke="#c9a227" />
            <text x={cx} y={H - 8} textAnchor="middle" fontSize="11" fill={last ? '#16233f' : '#5b6677'} fontWeight={last ? 700 : 500} fontFamily="Tajawal, sans-serif">
              {monthName(m.key)}
            </text>
            {last && m.collected > 0 && (
              <text x={cx + 1 + bw / 2} y={y(m.collected) - 5} textAnchor="middle" fontSize="10" fontWeight="700" fill="#16233f" fontFamily="Tajawal, sans-serif">
                {Math.round(m.collected).toLocaleString('en-US')}
              </text>
            )}
          </g>
        )
      })}
    </svg>
  )
}

/** «التحصيل والمستحقات» — the month, six months of trend, aging and the largest balances. */
export function FinanceCard({ finance }: { finance: Finance }) {
  const { can } = usePermissions()
  const current = finance.months[finance.months.length - 1]
  const month = current ? monthName(current.key) : ''
  const hasActivity = finance.months.some((m) => m.collected > 0 || m.invoiced > 0) || finance.aging.total > 0

  return (
    <Card labelledBy="dash-finance">
      <CardHead id="dash-finance" tone="success" icon={<Wallet className="size-4" />} title="التحصيل والمستحقات">
        {can('reports.financial') && <MoreLink href="/reports/financial">التقرير المالي</MoreLink>}
      </CardHead>

      {!hasActivity ? (
        <EmptyBlock
          icon={<Receipt className="size-5" />}
          title="لم تُصدر فواتير بعد"
          action={can('finance.invoices.create') ? { label: 'إصدار فاتورة', href: '/finance/invoices/create' } : null}
        >
          يظهر هنا التحصيل الشهري وأعمار المستحقات بعد إصدار أول فاتورة.
        </EmptyBlock>
      ) : (
        <>
          <dl className="grid grid-cols-3 gap-px border-b border-line-2 bg-line-2">
            {[
              { label: `محصّل ${month}`, value: finance.collected },
              { label: `مُفوتر ${month}`, value: finance.invoiced },
              { label: 'محصّل آخر 6 أشهر', value: finance.sixMonths },
            ].map((s) => (
              <div key={s.label} className="min-w-0 bg-white px-4 py-2.5">
                <dt className="truncate text-[11.5px] text-muted">{s.label}</dt>
                <dd dir="ltr" className="truncate text-end text-[15.5px] font-extrabold tabular-nums text-navy-900">{formatAmount(s.value)}</dd>
              </div>
            ))}
          </dl>

          <div className="flex items-center justify-between gap-2 px-4 pb-1 pt-3 text-[12.5px] font-bold text-ink-2">
            <span>آخر 6 أشهر</span>
            <span className="flex gap-3.5 text-[12px] font-medium text-muted">
              <span className="inline-flex items-center gap-1.5"><i aria-hidden="true" className="size-2.5 rounded-[3px] bg-navy-800" />محصّل</span>
              <span className="inline-flex items-center gap-1.5"><i aria-hidden="true" className="size-2.5 rounded-[3px] border border-gold-500 bg-gold-100" />مُفوتر</span>
            </span>
          </div>
          <div className="px-4 pb-1 pt-2">
            <MonthsChart months={finance.months} />
          </div>

          {finance.aging.total > 0 && (
            <>
              <div className="flex items-center justify-between gap-2 px-4 pb-2 pt-4 text-[12.5px] font-bold text-ink-2">
                <span>أعمار المستحقات</span>
                <span className="font-semibold text-muted">الإجمالي <Riyal value={formatAmount(finance.aging.total)} /></span>
              </div>
              <div
                role="img"
                aria-label={AGING.filter((b) => finance.aging[b.key] > 0).map((b) => `${b.label}: ${formatAmount(finance.aging[b.key])}`).join('، ')}
                className="mx-4 flex h-2.5 overflow-hidden rounded-md bg-line-2"
              >
                {AGING.map((b) => finance.aging[b.key] > 0 && (
                  <span key={b.key} style={{ width: `${(finance.aging[b.key] / finance.aging.total) * 100}%`, background: b.color }} />
                ))}
              </div>
              <dl className="grid grid-cols-2 gap-x-3 gap-y-2 px-4 pb-1 pt-2.5 text-[12px] sm:grid-cols-3">
                {AGING.filter((b) => finance.aging[b.key] > 0).map((b) => (
                  <div key={b.key} className="min-w-0">
                    <dt className="flex items-center gap-1.5 text-muted">
                      <i aria-hidden="true" className="size-2.5 shrink-0 rounded-[3px]" style={{ background: b.color }} />
                      <span>{b.range ? <><span dir="ltr">{b.range}</span> يوماً</> : b.label}</span>
                    </dt>
                    <dd dir="ltr" className="ps-4 text-end font-extrabold tabular-nums text-ink">{formatAmount(finance.aging[b.key])}</dd>
                  </div>
                ))}
              </dl>
            </>
          )}

          {finance.topBalances.length > 0 && (
            <>
              <div className="px-4 pb-1 pt-4 text-[12.5px] font-bold text-ink-2">أعلى الأرصدة المستحقة</div>
              <ol className="divide-y divide-line-2 pb-1.5">
                {finance.topBalances.map((b) => (
                  <li key={b.clientId} className="grid grid-cols-[minmax(0,1fr)_120px] items-center gap-2.5 px-4 py-2">
                    <div className="min-w-0">
                      {b.invoices === 1 || can('clients.view') ? (
                        <Link href={b.invoices === 1 ? `/finance/invoices/${b.invoiceId}` : `/clients/${b.clientId}`} className="block truncate rounded text-[13px] font-semibold text-ink underline-offset-[3px] hover:text-navy-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-500/70">
                          {b.client}
                        </Link>
                      ) : (
                        <span className="block truncate text-[13px] font-semibold text-ink">{b.client}</span>
                      )}
                      <span className="block truncate text-[12px] text-subtle">
                        {b.invoices === 1
                          ? <><span dir="ltr" className="font-mono">{b.invoiceNumber}</span>{b.status ? ` · ${b.status}` : ''}</>
                          : `${b.invoices} فواتير`}
                      </span>
                    </div>
                    <div className="text-start">
                      <span dir="ltr" className="block text-[13.5px] font-extrabold tabular-nums text-ink">{formatAmount(b.balance)}</span>
                      <span className={b.dueDays < 0 ? 'block text-[11px] font-bold text-danger' : 'block text-[11px] font-bold text-info'}>
                        {b.dueDays < 0 ? `متأخرة ${lateBy(b.dueDays)}` : `تستحق ${relativeDays(b.dueDays)}`}
                      </span>
                    </div>
                  </li>
                ))}
              </ol>
            </>
          )}
        </>
      )}
    </Card>
  )
}
