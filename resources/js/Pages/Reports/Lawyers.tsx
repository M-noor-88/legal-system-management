import { Users, BarChart3, Banknote } from 'lucide-react'
import { ReportLayout, ChartCard, type ReportFilters } from '@/Components/reports/ReportKit'
import { BarList } from '@/Components/charts/Charts'
import { formatMoney } from '@/lib/invoices'

interface LawyerRow {
  id: string; name: string
  activeCases: number; hearings: number; tasks: number; completedTasks: number; revenue: number
}

interface Props { lawyers: LawyerRow[]; filters: ReportFilters }

export default function LawyersReport({ lawyers, filters }: Props) {
  const revenueData = lawyers.filter((l) => l.revenue > 0).map((l) => ({ label: l.name, value: l.revenue }))

  return (
    <ReportLayout icon={<Users className="size-6" />} title="أداء المحامين" subtitle="مؤشرات أداء كل محامٍ خلال الفترة المحددة" baseUrl="/reports/lawyers" filters={filters}>
      {revenueData.length > 0 && (
        <ChartCard icon={<Banknote className="size-[18px]" />} title="الإيراد حسب المحامي" iconClass="bg-[#e4f6ee] text-[#1f9d6b]">
          <BarList data={revenueData} formatValue={(v) => `${formatMoney(v)} ريال`} />
        </ChartCard>
      )}

      <ChartCard icon={<BarChart3 className="size-[18px]" />} title="جدول الأداء" action={<span className="text-[12.5px] text-[#8a94a6]">{lawyers.length} محامٍ</span>}>
        {lawyers.length === 0 ? (
          <p className="py-6 text-center text-sm text-[#8a94a6]">لا يوجد محامون مسجّلون</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#e3e8f0] text-[12px] uppercase text-[#8a94a6]">
                  <th className="px-3 py-2.5 text-right font-semibold">المحامي</th>
                  <th className="px-3 py-2.5 text-right font-semibold">قضايا نشطة</th>
                  <th className="px-3 py-2.5 text-right font-semibold">الجلسات</th>
                  <th className="px-3 py-2.5 text-right font-semibold">المهام</th>
                  <th className="px-3 py-2.5 text-right font-semibold">المكتملة</th>
                  <th className="px-3 py-2.5 text-right font-semibold">الإيراد</th>
                </tr>
              </thead>
              <tbody>
                {lawyers.map((l) => (
                  <tr key={l.id} className="border-b border-[#eef1f6] transition-colors hover:bg-[#fafbfd]">
                    <td className="px-3 py-3 font-semibold text-[#1c2434]">{l.name}</td>
                    <td className="px-3 py-3 tabular-nums text-[#5b6677]" dir="ltr">{l.activeCases}</td>
                    <td className="px-3 py-3 tabular-nums text-[#5b6677]" dir="ltr">{l.hearings}</td>
                    <td className="px-3 py-3 tabular-nums text-[#5b6677]" dir="ltr">{l.tasks}</td>
                    <td className="px-3 py-3 tabular-nums text-[#5b6677]" dir="ltr">{l.completedTasks}</td>
                    <td className="px-3 py-3 font-bold tabular-nums text-[#16233f]" dir="ltr">{formatMoney(l.revenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </ChartCard>
    </ReportLayout>
  )
}
