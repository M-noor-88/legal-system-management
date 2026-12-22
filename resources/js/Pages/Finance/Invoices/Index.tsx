import { Head, router } from '@inertiajs/react'
import { Receipt, Plus } from 'lucide-react'
import AppLayout from '@/Layouts/AppLayout'
import { PageWrapper } from '@/Components/shared/PageWrapper'
import { PageHeader } from '@/Components/shared/PageHeader'
import { Button } from '@/Components/ui/Button'
import { Card } from '@/Components/ui/Card'
import { DataTable, Pagination, type Column } from '@/Components/ui/DataTable'
import { EmptyState } from '@/Components/ui/EmptyState'
import { cn } from '@/lib/utils'
import { INVOICE_STATUS_LABELS, INVOICE_STATUS_COLORS, formatMoney } from '@/lib/invoices'
import type { Invoice, Client, PaginatedData } from '@/types/models'
import type { PageProps } from '@/types/inertia'

type Option = { value: string; name: string }

type InvoiceRow = Invoice & {
  paid_total: string | null
  client?: Pick<Client, 'id' | 'name' | 'type'>
}

interface Props extends PageProps {
  invoices: PaginatedData<InvoiceRow>
  filters:  { search?: string; status?: string }
  statuses: Option[]
}

export default function InvoicesIndex({ invoices, filters, statuses }: Props) {
  function applyFilter(extra: Record<string, string>) {
    router.get('/finance/invoices', { ...filters, ...extra }, { preserveState: true, replace: true })
  }

  const columns: Column<InvoiceRow>[] = [
    {
      key: 'invoice_number',
      header: 'رقم الفاتورة',
      render: (i) => (
        <span dir="ltr" className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-xs font-semibold text-[#1e2f54]">
          {i.invoice_number}
        </span>
      ),
    },
    {
      key: 'client',
      header: 'العميل',
      render: (i) => <span className="text-sm text-slate-700">{i.client?.name ?? '—'}</span>,
    },
    {
      key: 'issued_at',
      header: 'تاريخ الإصدار',
      render: (i) => (
        <span dir="ltr" className="text-xs text-slate-500 tabular-nums">
          {i.issued_at ? new Date(i.issued_at).toLocaleDateString('ar-SA') : '—'}
        </span>
      ),
    },
    {
      key: 'total',
      header: 'الإجمالي',
      render: (i) => (
        <span dir="ltr" className="text-sm font-semibold text-slate-800 tabular-nums">
          {formatMoney(i.total)} <span className="text-xs font-normal text-slate-400">ريال</span>
        </span>
      ),
    },
    {
      key: 'status',
      header: 'الحالة',
      render: (i) => (
        <span className={cn('inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-medium', INVOICE_STATUS_COLORS[i.status] ?? 'bg-slate-100')}>
          {INVOICE_STATUS_LABELS[i.status] ?? i.status}
        </span>
      ),
    },
    {
      key: 'due_at',
      header: 'الاستحقاق',
      render: (i) => (
        <span dir="ltr" className="text-xs text-slate-500 tabular-nums">
          {i.due_at ? new Date(i.due_at).toLocaleDateString('ar-SA') : '—'}
        </span>
      ),
    },
  ]

  return (
    <AppLayout>
      <Head title="الفواتير" />
      <PageWrapper>
        <PageHeader
          title="الفواتير الضريبية"
          subtitle="إصدار ومتابعة الفواتير المتوافقة مع هيئة الزكاة والضريبة"
          icon={<Receipt className="size-5" />}
          actions={
            <Button onClick={() => router.visit('/finance/invoices/create')}>
              <Plus className="size-4" />
              فاتورة جديدة
            </Button>
          }
        />

        <div className="space-y-4 p-6">
          {/* Filters */}
          <div className="flex flex-wrap gap-3">
            <input
              type="search"
              defaultValue={filters.search ?? ''}
              onKeyDown={(e) => { if (e.key === 'Enter') applyFilter({ search: (e.target as HTMLInputElement).value }) }}
              placeholder="بحث برقم الفاتورة أو اسم العميل…"
              className="h-9 w-64 rounded-md border border-slate-200 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#111d3c]/20"
            />
            <select
              value={filters.status ?? ''}
              onChange={(e) => applyFilter({ status: e.target.value })}
              className="h-9 rounded-md border border-slate-200 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#111d3c]/20"
            >
              <option value="">جميع الحالات</option>
              {statuses.map((s) => <option key={s.value} value={s.value}>{s.name}</option>)}
            </select>
          </div>

          {/* Table */}
          <Card className="overflow-hidden p-0">
            {invoices.data.length === 0 ? (
              <EmptyState
                icon={<Receipt className="size-8" />}
                title="لا توجد فواتير بعد"
                description="أصدر أول فاتورة ضريبية لعميل من عقد أتعاب أو بشكل مستقل"
                action={{ label: 'إصدار فاتورة', onClick: () => router.visit('/finance/invoices/create') }}
              />
            ) : (
              <>
                <DataTable
                  columns={columns}
                  data={invoices.data}
                  keyExtract={(i) => i.id}
                  onRowClick={(i) => router.visit(`/finance/invoices/${i.id}`)}
                />
                <Pagination
                  currentPage={invoices.current_page}
                  lastPage={invoices.last_page}
                  onPrev={() => router.visit(invoices.prev_page_url ?? '#')}
                  onNext={() => router.visit(invoices.next_page_url ?? '#')}
                />
              </>
            )}
          </Card>
        </div>
      </PageWrapper>
    </AppLayout>
  )
}
