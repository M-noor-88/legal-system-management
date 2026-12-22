import type { ReactNode } from 'react'
import { Link } from '@inertiajs/react'
import type { LucideIcon } from 'lucide-react'
import { Briefcase, ClipboardList, Gavel, Receipt, Scale, Wallet } from 'lucide-react'
import { cn } from '@/lib/utils'
import { usePermissions } from '@/lib/permissions'
import { AR_DAYS, countNoun, formatAmount, formatCount, formatDayShort, monthName, parseYmd } from '@/lib/format'
import { TONE } from './kit'
import type { DashboardAccess, Kpis } from './types'

interface Tile {
  key: string
  icon: LucideIcon
  tone: keyof typeof TONE
  label: string
  value: ReactNode
  context: ReactNode
  href: string | null
}

/** «اليوم» / «غداً» / «الأحد 18 أكتوبر» for the nearest hearing. */
function nearestDay(date: string, today: string): string {
  if (date === today) return 'اليوم'
  const a = parseYmd(date), b = parseYmd(today)
  if (a && b && Date.UTC(a.y, a.m - 1, a.d) - Date.UTC(b.y, b.m - 1, b.d) === 86_400_000) return 'غداً'
  return a ? `${AR_DAYS[a.weekday]} ${formatDayShort(date)}` : date
}

const Num = ({ children }: { children: ReactNode }) => <span dir="ltr" className="tabular-nums">{children}</span>

/**
 * The headline figures, each linking to the list it summarises (only when the
 * user may open that list). A tile appears only for a section the server sent.
 */
export function KpiStrip({ kpis, access, today }: { kpis: Kpis; access: DashboardAccess; today: string }) {
  const { can } = usePermissions()
  const tiles: Tile[] = []

  if (kpis.cases) {
    tiles.push({
      key: 'cases', icon: Scale, tone: 'info',
      label: access.cases === 'own' ? 'قضاياي النشطة' : 'القضايا النشطة',
      value: <Num>{formatCount(kpis.cases.active)}</Num>,
      context: <>من أصل <Num>{formatCount(kpis.cases.total)}</Num> · مغلقة <Num>{formatCount(kpis.cases.closed)}</Num></>,
      href: can('cases.viewAny') ? '/cases' : null,
    })
  }

  if (kpis.hearings) {
    const n = kpis.hearings.nearest
    tiles.push({
      key: 'hearings', icon: Gavel, tone: 'gold',
      label: 'جلسات خلال 7 أيام',
      value: <Num>{formatCount(kpis.hearings.next7)}</Num>,
      context: n ? <>الأقرب {nearestDay(n.date, today)} <Num>{n.time}</Num></> : 'لا جلسات مجدولة قادمة',
      href: can('hearings.viewAny') ? '/hearings?status=scheduled' : null,
    })
  }

  if (kpis.tasks) {
    tiles.push({
      key: 'tasks', icon: ClipboardList, tone: 'navy',
      label: access.tasks === 'own' ? 'مهامي المفتوحة' : 'مهام مفتوحة',
      value: <Num>{formatCount(kpis.tasks.open)}</Num>,
      context: (
        <>
          <span className={cn(kpis.tasks.overdue > 0 && 'font-bold text-danger')}>متأخرة <Num>{formatCount(kpis.tasks.overdue)}</Num></span>
          {' · '}تستحق اليوم <Num>{formatCount(kpis.tasks.dueToday)}</Num>
        </>
      ),
      href: can('tasks.viewAny') ? '/tasks' : null,
    })
  }

  if (kpis.revenue) {
    const r = kpis.revenue
    tiles.push({
      key: 'revenue', icon: Wallet, tone: 'success',
      label: `تحصيل ${monthName(r.monthKey)}`,
      value: <><Num>{formatAmount(r.month)}</Num><small className="ms-1.5 text-[11.5px] font-bold text-subtle">ر.س</small></>,
      context: r.changePct === null
        ? `لا تحصيل في ${monthName(r.previousKey)}`
        : (
          <>
            <span className={cn('font-bold', r.changePct >= 0 ? 'text-success' : 'text-danger')}>
              {r.changePct >= 0 ? '▲' : '▼'} <Num>{Math.abs(r.changePct)}%</Num>
            </span>
            {' '}عن {monthName(r.previousKey)}
          </>
        ),
      href: can('reports.financial') ? '/reports/financial' : null,
    })
  }

  if (kpis.receivables) {
    const r = kpis.receivables
    tiles.push({
      key: 'receivables', icon: Receipt, tone: 'danger',
      label: 'مستحقات غير محصّلة',
      value: <><Num>{formatAmount(r.outstanding)}</Num><small className="ms-1.5 text-[11.5px] font-bold text-subtle">ر.س</small></>,
      context: r.overdueCount > 0
        ? (
          <>
            <span className="font-bold text-danger">متأخرة <Num>{formatAmount(r.overdueAmount)}</Num></span>
            {' · '}{countNoun(r.overdueCount, { one: 'فاتورة واحدة', two: 'فاتورتان', few: 'فواتير', many: 'فاتورة' })}
          </>
        )
        : 'لا فواتير متأخرة',
      href: can('finance.invoices.viewAny') ? '/finance/invoices' : null,
    })
  }

  if (kpis.requests) {
    const r = kpis.requests
    tiles.push({
      key: 'requests', icon: Briefcase, tone: 'gold',
      label: access.requests === 'own' ? 'طلباتي المفتوحة' : 'طلبات قانونية مفتوحة',
      value: <Num>{formatCount(r.open)}</Num>,
      context: r.unassigned !== null
        ? <><span className={cn(r.unassigned > 0 && 'font-bold text-warning')}>دون إسناد <Num>{formatCount(r.unassigned)}</Num></span> · للاعتماد <Num>{formatCount(r.underReview)}</Num></>
        : <>للاعتماد <Num>{formatCount(r.underReview)}</Num> · لدى الشركة <Num>{formatCount(r.pendingClient)}</Num></>,
      href: can('advisory.requests.viewAny') ? '/advisory/requests' : null,
    })
  }

  if (tiles.length === 0) return null

  return (
    <div
      role="list"
      aria-label="المؤشرات الرئيسية"
      className={cn('mb-4 grid grid-cols-1 gap-3 min-[420px]:grid-cols-2', GRID[tiles.length])}
    >
      {tiles.map((t) => <KpiTile key={t.key} tile={t} />)}
    </div>
  )
}

/** Literal class strings per tile count, so Tailwind generates every one. */
const GRID: Record<number, string> = {
  1: 'min-[420px]:grid-cols-1',
  2: '',
  3: 'md:grid-cols-3',
  4: 'lg:grid-cols-4',
  5: 'md:grid-cols-3 2xl:grid-cols-5',
  6: 'md:grid-cols-3 2xl:grid-cols-6',
}

function KpiTile({ tile }: { tile: Tile }) {
  const Icon = tile.icon
  const body = (
    <>
      <span aria-hidden="true" className={cn('grid size-[34px] shrink-0 place-items-center rounded-[9px]', TONE[tile.tone])}>
        <Icon className="size-[17px]" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[12px] font-medium text-muted">{tile.label}</span>
        <span className="block whitespace-nowrap text-[22px] font-extrabold leading-tight text-navy-900">{tile.value}</span>
        <span className="block truncate text-[12px] text-subtle">{tile.context}</span>
      </span>
    </>
  )

  const cls = 'flex min-w-0 gap-3 rounded-xl border border-line bg-white px-4 py-3.5 shadow-card'

  return (
    <div role="listitem" className="min-w-0">
      {tile.href ? (
        <Link
          href={tile.href}
          className={cn(cls, 'transition-colors hover:border-[#cfd6e2] hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-500/70')}
        >
          {body}
        </Link>
      ) : (
        <div className={cls}>{body}</div>
      )}
    </div>
  )
}
