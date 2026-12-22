import { Gavel, CalendarCheck2, CalendarClock, CalendarX2, PieChart, Users } from 'lucide-react'
import { StatCard, T } from '@/Components/shared/DetailKit'
import { ReportLayout, ChartCard, type ReportFilters } from '@/Components/reports/ReportKit'
import { DonutChart, BarList, ChartLegend } from '@/Components/charts/Charts'

interface HearingsReport {
  totals: { total: number; completed: number; scheduled: number; cancelled: number }
  byStatus: { status: string; label: string; count: number }[]
  byLawyer: { lawyer: string; count: number }[]
}

interface Props { report: HearingsReport; filters: ReportFilters }

export default function HearingsReport({ report, filters }: Props) {
  const { totals } = report
  const statusData = report.byStatus.map((s) => ({ label: s.label, value: s.count }))
  const lawyerData = report.byLawyer.map((l) => ({ label: l.lawyer, value: l.count }))

  return (
    <ReportLayout icon={<Gavel className="size-6" />} title="تقرير الجلسات" subtitle="الجلسات حسب الحالة وتوزيعها على المحامين" baseUrl="/reports/hearings" filters={filters}>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard icon={<Gavel className="size-6" />} tone={T.info} label="إجمالي الجلسات" value={totals.total.toLocaleString('en-US')} />
        <StatCard icon={<CalendarCheck2 className="size-6" />} tone={T.success} label="مكتملة" value={totals.completed.toLocaleString('en-US')} />
        <StatCard icon={<CalendarClock className="size-6" />} tone={T.gold} label="قادمة" value={totals.scheduled.toLocaleString('en-US')} />
        <StatCard icon={<CalendarX2 className="size-6" />} tone={T.danger} label="ملغاة" value={totals.cancelled.toLocaleString('en-US')} />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <ChartCard icon={<PieChart className="size-[18px]" />} title="حسب حالة الجلسة">
          {statusData.length === 0 ? (
            <p className="py-6 text-center text-sm text-[#8a94a6]">لا توجد بيانات</p>
          ) : (
            <div className="flex flex-wrap items-center gap-5">
              <DonutChart data={statusData} centerValue={statusData.reduce((s, d) => s + d.value, 0)} centerLabel="جلسة" />
              <ChartLegend data={statusData} />
            </div>
          )}
        </ChartCard>

        <ChartCard icon={<Users className="size-[18px]" />} title="الجلسات حسب المحامي">
          {lawyerData.length === 0 ? <p className="py-6 text-center text-sm text-[#8a94a6]">لا توجد بيانات</p> : <BarList data={lawyerData} />}
        </ChartCard>
      </div>
    </ReportLayout>
  )
}
