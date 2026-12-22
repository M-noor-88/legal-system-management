import { Head, router } from '@inertiajs/react'
import { Wallet, Plus } from 'lucide-react'
import AppLayout from '@/Layouts/AppLayout'
import { PageWrapper } from '@/Components/shared/PageWrapper'
import { PageHeader } from '@/Components/shared/PageHeader'
import { Button } from '@/Components/ui/Button'
import { Card } from '@/Components/ui/Card'
import { DataTable, Pagination, type Column } from '@/Components/ui/DataTable'
import { EmptyState } from '@/Components/ui/EmptyState'
import { formatMoney } from '@/lib/invoices'
import { useLookup } from '@/lib/lookups'
import type { Receipt, Invoice, Client, User, PaginatedData } from '@/types/models'
import type { PageProps } from '@/types/inertia'

type ReceiptRow = Receipt & {
  invoice?:  Pick<Invoice, 'id' | 'invoice_number'>
  client?:   Pick<Client, 'id' | 'name'>
  recorder?: Pick<User, 'id' | 'name'>
}

interface Props extends PageProps {
  receipts: PaginatedData<ReceiptRow>
  filters:  { search?: string }
}

export default function ReceiptsIndex({ receipts, filters }: Props) {
  const paymentMethods = useLookup('payment_method')
  function applyFilter(extra: Record<string, string>) {
    router.get('/finance/receipts', { ...filters, ...extra }, { preserveState: true, replace: true })
  }

  const columns: Column<ReceiptRow>[] = [
    {
      key: 'receipt_number',
      header: 'رقم السند',
      render: (r) => (
        <span dir="ltr" className="font-mono text-xs font-semibold text-[#1e2f54]">{r.receipt_number}</span>
      ),
    },
    {
      key: 'invoice',
      header: 'الفاتورة',
      render: (r) => <span dir="ltr" className="font-mono text-xs text-slate-500">{r.invoice?.invoice_number ?? '—'}</span>,
    },
    {
      key: 'client',
      header: 'العميل',
      render: (r) => <span className="text-sm text-slate-700">{r.client?.name ?? '—'}</span>,
    },
    {
      key: 'amount_collected',
      header: 'المبلغ',
      render: (r) => (
        <span dir="ltr" className="text-sm font-semibold tabular-nums text-slate-800">
          {formatMoney(r.amount_collected)} <span className="text-xs font-normal text-slate-400">ريال</span>
        </span>
      ),
    },
    {
      key: 'payment_method',
      header: 'طريقة السداد',
      render: (r) => <span className="text-sm text-slate-600">{paymentMethods.label(r.payment_method)}</span>,
    },
    {
      key: 'paid_at',
      header: 'تاريخ السداد',
      render: (r) => (
        <span dir="ltr" className="text-xs tabular-nums text-slate-500">
          {r.paid_at ? new Date(r.paid_at).toLocaleDateString('ar-SA') : '—'}
        </span>
      ),
    },
  ]

  return (
    <AppLayout>
      <Head title="سندات القبض" />
      <PageWrapper>
        <PageHeader
          title="سندات القبض"
          subtitle="سجل المدفوعات المحصّلة على الفواتير"
          icon={<Wallet className="size-5" />}
          actions={
            <Button onClick={() => router.visit('/finance/receipts/create')}>
              <Plus className="size-4" />
              سند جديد
            </Button>
          }
        />

        <div className="space-y-4 p-6">
          <div className="flex flex-wrap gap-3">
            <input
              type="search"
              defaultValue={filters.search ?? ''}
              onKeyDown={(e) => { if (e.key === 'Enter') applyFilter({ search: (e.target as HTMLInputElement).value }) }}
              placeholder="بحث برقم السند أو اسم العميل…"
              className="h-9 w-64 rounded-md border border-slate-200 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#111d3c]/20"
            />
          </div>

          <Card className="overflow-hidden p-0">
            {receipts.data.length === 0 ? (
              <EmptyState
                icon={<Wallet className="size-8" />}
                title="لا توجد سندات قبض"
                description="سجّل أول سند قبض عند تحصيل دفعة من عميل"
                action={{ label: 'سند جديد', onClick: () => router.visit('/finance/receipts/create') }}
              />
            ) : (
              <>
                <DataTable
                  columns={columns}
                  data={receipts.data}
                  keyExtract={(r) => r.id}
                  onRowClick={(r) => router.visit(`/finance/receipts/${r.id}`)}
                />
                <Pagination
                  currentPage={receipts.current_page}
                  lastPage={receipts.last_page}
                  onPrev={() => router.visit(receipts.prev_page_url ?? '#')}
                  onNext={() => router.visit(receipts.next_page_url ?? '#')}
                />
              </>
            )}
          </Card>
        </div>
      </PageWrapper>
    </AppLayout>
  )
}
