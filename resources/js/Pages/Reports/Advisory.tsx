import { Link, router } from '@inertiajs/react'
import {
  AlarmClock, Briefcase, Building2, CalendarClock, CheckCircle2, Clock,
  FileCheck, ListChecks, PieChart, Scale, TrendingUp, UserX,
} from 'lucide-react'
import { Badge, Marker, StatCard, T, fmtDate } from '@/Components/shared/DetailKit'
import { ReportLayout, ChartCard, type ReportFilters } from '@/Components/reports/ReportKit'
import { AreaChart, BarList, ChartLegend, DonutChart } from '@/Components/charts/Charts'
import { obligationDueRisk, obligationStatus } from '@/lib/advisory'
import { cn } from '@/lib/utils'

/**
 * Mirrors ReportService::advisory() exactly.
 *
 * TWO time semantics, and the page has to keep them visibly apart or the
 * numbers get misread: `totals`/`byType`/`byStatus`/`byMonth`/`team` describe
 * the cohort of requests REGISTERED inside the window, while `contracts` and
 * `obligations` are counted as they stand today and ignore it entirely — which
 * is why they live under a section headed «الوضع الحالي».
 */
interface AdvisoryReport {
  totals: {
    total: number; unassigned: number; open: number; completed: number
    converted: number; cancelled: number; overdue: number; avgDays: number | null
  }
  byType:   { type: string; label: string; count: number }[]
  byStatus: { status: string; label: string; count: number }[]
  byMonth:  { month: string; label: string; received: number }[]
  team: {
    id: string | null; name: string; total: number
    completed: number; overdue: number; avgDays: number | null
  }[]
  contracts: {
    total: number; underReview: number; reviewed: number
    signed: number; expired: number; expiringSoon: number
  }
  obligations: {
    open: number; overdue: number; dueSoon: number
    upcoming: { id: string; title: string; dueDate: string; status: string; client: string }[]
  }
}

interface ClientOption { id: string; name: string; company_name: string | null }

interface Props {
  report: AdvisoryReport
  filters: ReportFilters & { client: string | null }
  clients: ClientOption[]
}

const EMPTY = <p className="py-6 text-center text-sm text-[#8a94a6]">لا توجد بيانات</p>

export default function AdvisoryReportPage({ report, filters, clients }: Props) {
  const { totals, contracts, obligations } = report

  const typeData   = report.byType.map((t) => ({ label: t.label, value: t.count }))
  const statusData = report.byStatus.map((s) => ({ label: s.label, value: s.count }))
  const trendData  = report.byMonth.map((m) => ({ label: m.label, value: m.received }))

  const selected = clients.find((c) => c.id === filters.client)
  const scopeName = selected ? (selected.company_name || selected.name) : null

  return (
    <ReportLayout
      icon={<Briefcase className="size-6" />}
      title="تقرير الاستشارات"
      subtitle={scopeName
        ? `الطلبات القانونية وأداء الفريق — ${scopeName}`
        : 'الطلبات القانونية والعقود والالتزامات وأداء الفريق'}
      baseUrl="/advisory/reports"
      filters={filters}
      params={{ client: filters.client }}
      // Not «التقارير»: /reports is gated on `reports.financial`, and a role
      // composed with `advisory.reports` alone would follow that crumb into a 403.
      parent={{ label: 'الإدارة القانونية للشركات', href: '/advisory/requests' }}
      controls={
        <div className="flex flex-col gap-1.5">
          <label htmlFor="client-filter" className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            العميل
          </label>
          <select
            id="client-filter"
            defaultValue={filters.client ?? ''}
            onChange={(e) => {
              // Navigate on pick rather than waiting for «تطبيق الفلتر»: the
              // dates are a range you finish typing, a company is a choice you
              // have already made. `client` is omitted rather than sent empty —
              // the controller checks the value's shape, not its presence.
              const client = e.target.value
              router.get(
                '/advisory/reports',
                { ...(client ? { client } : {}), from: filters.from, to: filters.to },
                { preserveState: true, preserveScroll: true },
              )
            }}
            className="h-10 min-w-[13rem] rounded-md border border-slate-200 bg-white px-3 text-sm transition-colors focus:border-[#1e2f54] focus:outline-none focus:ring-2 focus:ring-[#1e2f54]/20"
          >
            <option value="">كل العملاء</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>{c.company_name || c.name}</option>
            ))}
          </select>
        </div>
      }
    >
      {/* ── The cohort ─────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          icon={<Briefcase className="size-6" />} tone={T.info}
          label="طلبات وردت" value={totals.total.toLocaleString('en-US')} hint="خلال الفترة"
        />
        <StatCard
          icon={<CheckCircle2 className="size-6" />} tone={T.success}
          label="منجزة" value={(totals.completed + totals.converted).toLocaleString('en-US')}
          hint={totals.converted > 0 ? `منها ${totals.converted} تحوّلت إلى قضايا` : 'من طلبات الفترة'}
        />
        <StatCard
          icon={<AlarmClock className="size-6" />} tone={totals.overdue > 0 ? T.danger : T.neutral}
          label="متأخرة" value={totals.overdue.toLocaleString('en-US')} hint="تجاوزت الاستحقاق ولم تُنجز"
        />
        <StatCard
          icon={<Clock className="size-6" />} tone={T.gold}
          label="متوسط زمن الإنجاز"
          value={totals.avgDays !== null ? totals.avgDays.toLocaleString('en-US') : '—'}
          hint={totals.avgDays !== null ? 'يوم من التسجيل إلى الاعتماد' : 'لم يُنجز شيء بعد'}
        />
      </div>

      {/* The unowned pile earns its own line rather than a tile: it is not a
          metric to watch, it is a queue somebody has to empty today. */}
      {totals.unassigned > 0 && (
        <ChartCard
          icon={<UserX className="size-[18px]" />}
          title="طلبات بلا إسناد"
          iconClass="bg-[#fdeceb] text-[#d24a4a]"
          action={
            <Link href="/advisory/requests?unassigned=1" className="text-[12.5px] font-semibold text-[#27406f] underline underline-offset-4">
              فتح صندوق غير المعيّنة
            </Link>
          }
        >
          <p className="text-sm text-[#4a5568]">
            <span className="font-bold text-[#d24a4a]">{totals.unassigned.toLocaleString('en-US')}</span>{' '}
            من طلبات هذه الفترة ما زالت بلا مُسنَد إليه — ولا يراها أي مستشار حتى تُسنَد.
          </p>
        </ChartCard>
      )}

      {/* Exactly ONE AreaChart on this page: Charts.tsx hard-codes the SVG
          gradient id `areaFill`, so a second one would inherit this one's fill. */}
      <ChartCard icon={<TrendingUp className="size-[18px]" />} title="الطلبات الواردة شهرياً">
        {trendData.length === 0 ? EMPTY : <AreaChart data={trendData} formatValue={(v) => `${v} طلب`} />}
      </ChartCard>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <ChartCard icon={<PieChart className="size-[18px]" />} title="حسب نوع الطلب">
          {typeData.length === 0 ? EMPTY : (
            <div className="flex flex-wrap items-center gap-5">
              <DonutChart data={typeData} centerValue={totals.total.toLocaleString('en-US')} centerLabel="طلب" />
              <ChartLegend data={typeData} />
            </div>
          )}
        </ChartCard>

        <ChartCard icon={<ListChecks className="size-[18px]" />} title="حسب حالة الطلب">
          {statusData.length === 0 ? EMPTY : <BarList data={statusData} />}
        </ChartCard>
      </div>

      {/* ── Team ───────────────────────────────────────────────────────── */}
      <ChartCard
        icon={<Scale className="size-[18px]" />}
        title="أداء الفريق"
        iconClass="bg-[#f1ebfb] text-[#7c5cd6]"
        action={<span className="text-[12.5px] text-[#8a94a6]">{report.team.length} صف</span>}
      >
        {report.team.length === 0 ? EMPTY : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#e3e8f0] text-[12px] uppercase text-[#8a94a6]">
                  <th className="pb-2 text-start font-semibold">المستشار</th>
                  <th className="pb-2 text-start font-semibold">الطلبات</th>
                  <th className="pb-2 text-start font-semibold">المنجزة</th>
                  <th className="pb-2 text-start font-semibold">المتأخرة</th>
                  <th className="pb-2 text-start font-semibold">متوسط الإنجاز</th>
                </tr>
              </thead>
              <tbody>
                {report.team.map((row) => (
                  <tr key={row.id ?? 'unassigned'} className="border-b border-[#f1f4f9] last:border-0">
                    <td className="py-2.5">
                      {row.id === null
                        ? <Marker tone={T.danger}>{row.name}</Marker>
                        : <span className="font-medium text-[#16233f]">{row.name}</span>}
                    </td>
                    <td className="py-2.5 tabular-nums" dir="ltr">{row.total.toLocaleString('en-US')}</td>
                    <td className="py-2.5 tabular-nums" dir="ltr">{row.completed.toLocaleString('en-US')}</td>
                    <td className={cn('py-2.5 tabular-nums', row.overdue > 0 && 'font-semibold text-[#d24a4a]')} dir="ltr">
                      {row.overdue.toLocaleString('en-US')}
                    </td>
                    <td className="py-2.5 tabular-nums" dir="ltr">
                      {row.avgDays !== null ? `${row.avgDays.toLocaleString('en-US')} يوم` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </ChartCard>

      {/* ── Snapshot ───────────────────────────────────────────────────── */}
      <div className="pt-1">
        <h2 className="text-[13px] font-bold uppercase tracking-wide text-[#8a94a6]">الوضع الحالي</h2>
        <p className="mt-1 text-[12.5px] text-[#8a94a6]">
          العقود والالتزامات تُحسب كما هي اليوم ولا تتبع الفترة المختارة — العقد الموقّع قبل سنتين ما زال عقداً قائماً.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <ChartCard
          icon={<FileCheck className="size-[18px]" />}
          title="عقود الشركات"
          iconClass="bg-[#e4f6ee] text-[#1f9d6b]"
          action={
            <Link href="/advisory/contracts" className="text-[12.5px] font-semibold text-[#27406f] underline underline-offset-4">
              فتح العقود
            </Link>
          }
        >
          {contracts.total === 0 ? EMPTY : (
            <>
              <BarList
                data={[
                  { label: 'موقّعة', value: contracts.signed },
                  { label: 'قيد المراجعة', value: contracts.underReview },
                  { label: 'تمّت مراجعتها', value: contracts.reviewed },
                  { label: 'منتهية', value: contracts.expired },
                ].filter((d) => d.value > 0)}
              />
              {contracts.expiringSoon > 0 && (
                <p className="mt-4 border-t border-[#f1f4f9] pt-3 text-sm text-[#4a5568]">
                  <Badge tone={T.warning}>{contracts.expiringSoon}</Badge>{' '}
                  عقد ينتهي خلال 30 يوماً.
                </p>
              )}
            </>
          )}
        </ChartCard>

        <ChartCard
          icon={<CalendarClock className="size-[18px]" />}
          title="أقرب الالتزامات"
          iconClass="bg-[#f6edd2] text-[#b8902a]"
          action={
            <span className="text-[12.5px] text-[#8a94a6]">
              {obligations.overdue > 0 && <span className="font-semibold text-[#d24a4a]">{obligations.overdue} متأخر · </span>}
              {obligations.open} مفتوح
            </span>
          }
        >
          {obligations.upcoming.length === 0 ? EMPTY : (
            <ul className="space-y-2.5">
              {obligations.upcoming.map((o) => {
                const risk = obligationDueRisk(o.dueDate, o.status)
                return (
                  <li key={o.id} className="flex flex-wrap items-center gap-2 border-b border-[#f1f4f9] pb-2.5 last:border-0 last:pb-0">
                    <span className="font-medium text-[#16233f]">{o.title}</span>
                    <span className="inline-flex items-center gap-1 text-[12.5px] text-[#8a94a6]">
                      <Building2 className="size-3.5" />
                      {o.client}
                    </span>
                    <span className="ms-auto flex items-center gap-2">
                      <span className="text-[12.5px] tabular-nums text-[#8a94a6]" dir="ltr">{fmtDate(o.dueDate)}</span>
                      <Badge tone={risk.text ? risk.tone : obligationStatus(o.status).tone}>
                        {risk.text ?? obligationStatus(o.status).label}
                      </Badge>
                    </span>
                  </li>
                )
              })}
            </ul>
          )}
        </ChartCard>
      </div>
    </ReportLayout>
  )
}
