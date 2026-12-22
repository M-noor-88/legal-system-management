import { Head, router } from '@inertiajs/react'
import { FileCheck, Plus } from 'lucide-react'
import AppLayout from '@/Layouts/AppLayout'
import { PageWrapper } from '@/Components/shared/PageWrapper'
import { PageHeader } from '@/Components/shared/PageHeader'
import { Button } from '@/Components/ui/Button'
import { Card } from '@/Components/ui/Card'
import { DataTable, Pagination, type Column } from '@/Components/ui/DataTable'
import { EmptyState } from '@/Components/ui/EmptyState'
import { cn } from '@/lib/utils'
import {
  CONTRACT_STATUS_LABELS, CONTRACT_STATUS_COLORS, formatMoney,
} from '@/lib/contracts'
import { useLookup } from '@/lib/lookups'
import type { FeeContract, Client, LegalCase, PaginatedData } from '@/types/models'
import type { PageProps } from '@/types/inertia'

type Option = { value: string; name: string }

type ContractRow = FeeContract & {
  total_billable: string | null
  client?: Pick<Client, 'id' | 'name' | 'type'>
  case?:   Pick<LegalCase, 'id' | 'case_number' | 'subject'>
}

interface Props extends PageProps {
  contracts: PaginatedData<ContractRow>
  filters:   { search?: string; status?: string; type?: string }
  statuses:  Option[]
  canCreate: boolean
}

export default function ContractsIndex({ contracts, filters, statuses, canCreate }: Props) {
  const contractType = useLookup('contract_type')
  function applyFilter(extra: Record<string, string>) {
    router.get('/finance/contracts', { ...filters, ...extra }, { preserveState: true, replace: true })
  }

  const columns: Column<ContractRow>[] = [
    {
      key: 'contract_number',
      header: 'رقم العقد',
      render: (c) => (
        <div className="min-w-[150px]">
          <span dir="ltr" className="font-mono font-medium text-[#111d3c]">{c.contract_number}</span>
          {c.case && <p className="text-xs text-slate-400 mt-0.5" dir="ltr">{c.case.case_number}</p>}
        </div>
      ),
    },
    {
      key: 'client',
      header: 'العميل',
      render: (c) => <span className="text-slate-700 text-sm">{c.client?.name ?? '—'}</span>,
    },
    {
      key: 'type',
      header: 'نوع الأتعاب',
      render: (c) => <span className="text-slate-600 text-sm">{contractType.label(c.type)}</span>,
    },
    {
      key: 'total_billable',
      header: 'الإجمالي (شامل الضريبة)',
      render: (c) => (
        <span dir="ltr" className="text-sm font-semibold text-slate-800 tabular-nums">
          {formatMoney(c.total_billable ?? '0')} <span className="text-xs font-normal text-slate-400">ريال</span>
        </span>
      ),
    },
    {
      key: 'installments_count',
      header: 'الدفعات',
      render: (c) => <span className="text-slate-600 text-sm tabular-nums">{c.installments_count}</span>,
    },
    {
      key: 'status',
      header: 'الحالة',
      render: (c) => (
        <span className={cn('inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium border', CONTRACT_STATUS_COLORS[c.status] ?? 'bg-slate-100')}>
          {CONTRACT_STATUS_LABELS[c.status] ?? c.status}
        </span>
      ),
    },
  ]

  return (
    <AppLayout>
      <Head title="عقود الأتعاب" />
      <PageWrapper>
        <PageHeader
          title="عقود الأتعاب"
          subtitle="إدارة العقود المالية مع العملاء وجداول الدفعات"
          icon={<FileCheck className="size-5" />}
          actions={
            canCreate && (
              <Button onClick={() => router.visit('/finance/contracts/create')}>
                <Plus className="size-4" />
                عقد جديد
              </Button>
            )
          }
        />

        <div className="p-6 space-y-4">
          {/* Filters */}
          <div className="flex flex-wrap gap-3">
            <input
              type="search"
              defaultValue={filters.search ?? ''}
              onKeyDown={(e) => { if (e.key === 'Enter') applyFilter({ search: (e.target as HTMLInputElement).value }) }}
              placeholder="بحث برقم العقد أو اسم العميل…"
              className="h-9 w-64 border border-slate-200 rounded-md px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#111d3c]/20"
            />
            <select
              value={filters.status ?? ''}
              onChange={(e) => applyFilter({ status: e.target.value })}
              className="h-9 border border-slate-200 rounded-md px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#111d3c]/20"
            >
              <option value="">جميع الحالات</option>
              {statuses.map((s) => <option key={s.value} value={s.value}>{s.name}</option>)}
            </select>
            <select
              value={filters.type ?? ''}
              onChange={(e) => applyFilter({ type: e.target.value })}
              className="h-9 border border-slate-200 rounded-md px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#111d3c]/20"
            >
              <option value="">جميع الأنواع</option>
              {contractType.options.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          </div>

          {/* Table */}
          <Card className="p-0 overflow-hidden">
            {contracts.data.length === 0 ? (
              <EmptyState
                icon={<FileCheck className="size-8" />}
                title="لا توجد عقود أتعاب"
                description="أنشئ أول عقد أتعاب لبدء السلسلة المالية مع العميل"
                action={canCreate ? { label: 'عقد جديد', onClick: () => router.visit('/finance/contracts/create') } : undefined}
              />
            ) : (
              <>
                <DataTable
                  columns={columns}
                  data={contracts.data}
                  keyExtract={(c) => c.id}
                  onRowClick={(c) => router.visit(`/finance/contracts/${c.id}`)}
                />
                <Pagination
                  currentPage={contracts.current_page}
                  lastPage={contracts.last_page}
                  onPrev={() => router.visit(contracts.prev_page_url ?? '#')}
                  onNext={() => router.visit(contracts.next_page_url ?? '#')}
                />
              </>
            )}
          </Card>
        </div>
      </PageWrapper>
    </AppLayout>
  )
}
