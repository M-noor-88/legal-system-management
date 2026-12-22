import { ClipboardList, CheckCircle2, AlertTriangle, Flag, PieChart, Users } from 'lucide-react'
import { StatCard, T } from '@/Components/shared/DetailKit'
import { ReportLayout, ChartCard, type ReportFilters } from '@/Components/reports/ReportKit'
import { DonutChart, BarList, ChartLegend } from '@/Components/charts/Charts'

interface TasksReport {
  totals: { total: number; completed: number; overdue: number }
  byStatus: { status: string; label: string; count: number }[]
  byPriority: { priority: string; label: string; count: number }[]
  byAssignee: { assignee: string; count: number }[]
}

interface Props { report: TasksReport; filters: ReportFilters }

const PRIORITY_COLOR: Record<string, string> = { high: '#d24a4a', medium: '#d39400', low: '#5b6677' }

export default function TasksReport({ report, filters }: Props) {
  const { totals } = report
  const statusData = report.byStatus.map((s) => ({ label: s.label, value: s.count }))
  const priorityData = report.byPriority.map((p) => ({ label: p.label, value: p.count, color: PRIORITY_COLOR[p.priority] }))
  const assigneeData = report.byAssignee.map((a) => ({ label: a.assignee, value: a.count }))

  return (
    <ReportLayout icon={<ClipboardList className="size-6" />} title="تقرير المهام" subtitle="المهام حسب الأولوية والحالة والموظف المسؤول" baseUrl="/reports/tasks" filters={filters}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard icon={<ClipboardList className="size-6" />} tone={T.info} label="إجمالي المهام" value={totals.total.toLocaleString('en-US')} />
        <StatCard icon={<CheckCircle2 className="size-6" />} tone={T.success} label="مكتملة" value={totals.completed.toLocaleString('en-US')} />
        <StatCard icon={<AlertTriangle className="size-6" />} tone={T.danger} label="متأخرة" value={totals.overdue.toLocaleString('en-US')} />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <ChartCard icon={<Flag className="size-[18px]" />} title="حسب الأولوية">
          {priorityData.length === 0 ? <p className="py-6 text-center text-sm text-[#8a94a6]">لا توجد بيانات</p> : <BarList data={priorityData} />}
        </ChartCard>

        <ChartCard icon={<PieChart className="size-[18px]" />} title="حسب الحالة">
          {statusData.length === 0 ? (
            <p className="py-6 text-center text-sm text-[#8a94a6]">لا توجد بيانات</p>
          ) : (
            <div className="flex flex-wrap items-center gap-5">
              <DonutChart data={statusData} centerValue={statusData.reduce((s, d) => s + d.value, 0)} centerLabel="مهمة" />
              <ChartLegend data={statusData} />
            </div>
          )}
        </ChartCard>
      </div>

      <ChartCard icon={<Users className="size-[18px]" />} title="المهام حسب الموظف">
        {assigneeData.length === 0 ? <p className="py-6 text-center text-sm text-[#8a94a6]">لا توجد بيانات</p> : <BarList data={assigneeData} />}
      </ChartCard>
    </ReportLayout>
  )
}
