import { Wallet, Receipt, TrendingDown, LineChart as LineIcon, CreditCard, FileText } from 'lucide-react'
import { StatCard, T } from '@/Components/shared/DetailKit'
import { ReportLayout, ChartCard, type ReportFilters } from '@/Components/reports/ReportKit'
import { AreaChart, BarList } from '@/Components/charts/Charts'
import { formatMoney, INVOICE_STATUS_LABELS } from '@/lib/invoices'

interface FinancialReport {
  totals: { invoiced: number; collected: number; outstanding: number; invoiceCount: number; receiptCount: number }
  byMonth: { month: string; label: string; invoiced: number; collected: number }[]
  byPaymentMethod: { method: string; label: string; total: number; count: number }[]
  byStatus: { status: string; label: string; count: number; total: number }[]
}

interface Props {
  report: FinancialReport
  filters: ReportFilters
}

export default function FinancialReport({ report, filters }: Props) {
  const { totals } = report

  return (
    <ReportLayout icon={<Wallet className="size-6" />} title="التقرير المالي" subtitle="الفواتير والتحصيل والمبالغ المستحقة" baseUrl="/reports/financial" filters={filters}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard icon={<Receipt className="size-6" />} tone={T.info} label="إجمالي الفواتير" value={formatMoney(totals.invoiced)} hint={`${totals.invoiceCount} فاتورة`} />
        <StatCard icon={<Wallet className="size-6" />} tone={T.success} label="إجمالي التحصيل" value={formatMoney(totals.collected)} hint={`${totals.receiptCount} سند قبض`} />
        <StatCard icon={<TrendingDown className="size-6" />} tone={T.danger} label="مبالغ مستحقة" value={formatMoney(totals.outstanding)} hint="غير محصّلة" />
      </div>

      <ChartCard icon={<LineIcon className="size-[18px]" />} title="التحصيل الشهري" iconClass="bg-[#e4f6ee] text-[#1f9d6b]">
        <AreaChart data={report.byMonth.map((m) => ({ label: m.label, value: m.collected }))} color="#1f9d6b" formatValue={(v) => `${formatMoney(v)} ريال`} />
      </ChartCard>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <ChartCard icon={<CreditCard className="size-[18px]" />} title="التحصيل حسب طريقة السداد">
          {report.byPaymentMethod.length === 0 ? (
            <p className="py-6 text-center text-sm text-[#8a94a6]">لا توجد مدفوعات في هذه الفترة</p>
          ) : (
            <BarList
              data={report.byPaymentMethod.map((m) => ({ label: m.label, value: m.total }))}
              formatValue={(v) => `${formatMoney(v)} ريال`}
            />
          )}
        </ChartCard>

        <ChartCard icon={<FileText className="size-[18px]" />} title="الفواتير حسب الحالة">
          {report.byStatus.length === 0 ? (
            <p className="py-6 text-center text-sm text-[#8a94a6]">لا توجد فواتير في هذه الفترة</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#e3e8f0] text-[12px] uppercase text-[#8a94a6]">
                  <th className="px-2 py-2.5 text-right font-semibold">الحالة</th>
                  <th className="px-2 py-2.5 text-right font-semibold">العدد</th>
                  <th className="px-2 py-2.5 text-right font-semibold">الإجمالي</th>
                </tr>
              </thead>
              <tbody>
                {report.byStatus.map((s) => (
                  <tr key={s.status} className="border-b border-[#eef1f6]">
                    <td className="px-2 py-2.5 text-[#1c2434]">{INVOICE_STATUS_LABELS[s.status as keyof typeof INVOICE_STATUS_LABELS] ?? s.label}</td>
                    <td className="px-2 py-2.5 tabular-nums text-[#5b6677]" dir="ltr">{s.count}</td>
                    <td className="px-2 py-2.5 font-semibold tabular-nums text-[#16233f]" dir="ltr">{formatMoney(s.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </ChartCard>
      </div>
    </ReportLayout>
  )
}
