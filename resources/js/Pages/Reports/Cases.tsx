import { Scale, FolderOpen, FolderCheck, Trophy, Clock, PieChart, ListChecks, Award } from 'lucide-react'
import { StatCard, T } from '@/Components/shared/DetailKit'
import { ReportLayout, ChartCard, type ReportFilters } from '@/Components/reports/ReportKit'
import { DonutChart, BarList, ChartLegend } from '@/Components/charts/Charts'

interface CasesReport {
  totals: { openedCount: number; closedCount: number; winRate: number | null; avgDuration: number | null }
  byStatus: { status: string; label: string; count: number }[]
  byType: { type: string; label: string; count: number }[]
  byOutcome: { outcome: string; label: string; count: number }[]
}

interface Props { report: CasesReport; filters: ReportFilters }

export default function CasesReport({ report, filters }: Props) {
  const { totals } = report
  const typeData = report.byType.map((t) => ({ label: t.label, value: t.count }))
  const statusData = report.byStatus.map((s) => ({ label: s.label, value: s.count }))

  return (
    <ReportLayout icon={<Scale className="size-6" />} title="تقرير القضايا" subtitle="التوزيع حسب الحالة والنوع ونسبة النجاح" baseUrl="/reports/cases" filters={filters}>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard icon={<FolderOpen className="size-6" />} tone={T.info} label="قضايا أُنشئت" value={totals.openedCount.toLocaleString('en-US')} hint="خلال الفترة" />
        <StatCard icon={<FolderCheck className="size-6" />} tone={T.neutral} label="قضايا أُغلقت" value={totals.closedCount.toLocaleString('en-US')} hint="خلال الفترة" />
        <StatCard icon={<Trophy className="size-6" />} tone={T.success} label="نسبة النجاح" value={totals.winRate !== null ? `${totals.winRate}%` : '—'} hint="من القضايا المحسومة" />
        <StatCard icon={<Clock className="size-6" />} tone={T.gold} label="متوسط مدة القضية" value={totals.avgDuration !== null ? totals.avgDuration.toLocaleString('en-US') : '—'} hint="يوم" />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <ChartCard icon={<PieChart className="size-[18px]" />} title="حسب نوع القضية">
          {typeData.length === 0 ? (
            <p className="py-6 text-center text-sm text-[#8a94a6]">لا توجد بيانات</p>
          ) : (
            <div className="flex flex-wrap items-center gap-5">
              <DonutChart data={typeData} centerValue={typeData.reduce((s, d) => s + d.value, 0)} centerLabel="قضية" />
              <ChartLegend data={typeData} />
            </div>
          )}
        </ChartCard>

        <ChartCard icon={<ListChecks className="size-[18px]" />} title="حسب حالة القضية">
          {statusData.length === 0 ? <p className="py-6 text-center text-sm text-[#8a94a6]">لا توجد بيانات</p> : <BarList data={statusData} />}
        </ChartCard>
      </div>

      {report.byOutcome.length > 0 && (
        <ChartCard icon={<Award className="size-[18px]" />} title="نتائج القضايا المُغلقة" iconClass="bg-[#f6edd2] text-[#b8902a]">
          <BarList data={report.byOutcome.map((o) => ({ label: o.label, value: o.count }))} />
        </ChartCard>
      )}
    </ReportLayout>
  )
}
