import { Head, Link, router } from '@inertiajs/react'
import { motion } from 'framer-motion'
import {
  FileCheck, Plus, Search, X, Layers, AlarmClock, RefreshCw, Archive,
  ArrowUp, ArrowDown, SearchX, Pencil, Building2, Signature,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import AppLayout from '@/Layouts/AppLayout'
import { Breadcrumb } from '@/Components/shared/Breadcrumb'
import {
  PageShell, PageHead, Badge, Empty, CARD, CARD_SOFT, BTN, T, STACK, RISE, FADE,
} from '@/Components/shared/DetailKit'
import { ActionMenu, type MenuAction } from '@/Components/ui/ActionMenu'
import { useConfirm } from '@/Components/ui/ConfirmDialog'
import { Pager } from '@/Components/ui/DataTable'
import { useLookup } from '@/lib/lookups'
import {
  contractStage, contractExpiryRisk, clientLabel, CONTRACT_SORTS, CONTRACT_WINDOWS,
} from '@/lib/advisory'
import { fmtCalendar } from '@/lib/dates'
import { reportError } from '@/lib/reportError'
import { cn } from '@/lib/utils'
import type { AdvisoryContract, PaginatedData } from '@/types/models'
import type { PageProps } from '@/types/inertia'

type Option = { value: string; name: string }

interface Filters {
  search:    string | null
  stage:     string | null
  client_id: string | null
  type:      string | null
  /** '30' | '60' | '90' — contracts whose end OR renewal date lands inside it. */
  window:    string | null
  sort:      string
  dir:       'asc' | 'desc'
  per_page:  number
}

interface Props extends PageProps {
  contracts:      PaginatedData<AdvisoryContract>
  filters:        Filters
  clientFilter?:  string | null
  stages:         Option[]
  stageCounts:    Record<string, number>
  stats:          { total: number; expiring: number; renewing: number; expired: number }
  windows:        string[]
  perPageOptions: number[]
  canCreate:      boolean
}

const SEARCH_DEBOUNCE_MS = 300

const CONTROL =
  'h-10 rounded-lg border border-[#e3e8f0] bg-white px-3 text-sm text-[#1c2434] transition-colors ' +
  'focus:border-[#27406f] focus:outline-none focus:ring-2 focus:ring-[#1e2f54]/15'

/**
 * The archive half of the advisory unit (D-08).
 *
 * The four figures at the top are the four questions this screen exists to
 * answer, and each is a filter in one click. «تنتهي قريباً» and «حان تجديدها»
 * are separate on purpose — they are different dates prompting different work,
 * which is the same distinction that gives a contract two reminder stamps
 * rather than one.
 */
export default function AdvisoryContractsIndex({
  contracts, filters, clientFilter, stages, stageCounts, stats,
  perPageOptions, canCreate,
}: Props) {
  const type = useLookup('advisory_contract_type')
  const { confirm, confirmDialog } = useConfirm()

  const [search, setSearch]     = useState(filters.search ?? '')
  const [fetching, setFetching] = useState(false)

  function apply(next: Partial<Record<keyof Filters, string | number | null>>) {
    // `page` is deliberately dropped: any filter change invalidates the offset,
    // and landing on page 7 of a 2-page result reads as an empty list.
    const merged = { ...filters, ...next } as Record<string, string | number | null>
    const params: Record<string, string | number> = {}
    for (const [key, value] of Object.entries(merged)) {
      if (value !== null && value !== '') params[key] = value
    }

    router.get('/advisory/contracts', params, {
      preserveState: true,
      preserveScroll: true,
      replace: true,
      only: ['contracts', 'filters', 'stageCounts', 'stats', 'clientFilter'],
    })
  }

  useEffect(() => {
    const off = [
      router.on('start', () => setFetching(true)),
      router.on('finish', () => setFetching(false)),
    ]
    return () => off.forEach((fn) => fn())
  }, [])

  const lastSearch = useRef(filters.search ?? '')

  useEffect(() => {
    if (search === lastSearch.current) return
    const timer = setTimeout(() => {
      lastSearch.current = search
      apply({ search })
    }, SEARCH_DEBOUNCE_MS)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search])

  function resetSearchInput() { lastSearch.current = ''; setSearch('') }

  function clearAll() {
    resetSearchInput()
    router.get('/advisory/contracts', {}, { preserveState: true, preserveScroll: true, replace: true })
  }

  async function archive(row: AdvisoryContract) {
    const ok = await confirm({
      title: `أرشفة العقد ${row.contract_number}؟`,
      message: `«${row.title}» — الأرشفة تُخرج العقد من الخدمة فيختفي من قوائم المتابعة ومن بوابة الشركة، ويبقى في السجل. لا تُقبل الأرشفة إن كانت عليه مراجعة جارية.`,
      confirmLabel: 'أرشفة العقد',
      tone: 'danger',
    })
    if (!ok) return

    router.post(`/advisory/contracts/${row.id}/archive`, {}, {
      preserveScroll: true,
      onError: reportError,
    })
  }

  /**
   * Unsigned ⟶ signed, without opening the edit form for the one field that
   * changes. Confirmed rather than fired on click, because signing is not a
   * neutral relabelling: it takes the contract out of the review derivation, so
   * a later addendum can no longer move its stage — which is exactly what the
   * message says.
   *
   * The current stage is read from the row rather than named literally: the
   * server grants this on a draft AND on a reviewed contract, and hardcoding
   * «مسوّدة» would make the dialog lie on the commoner of the two.
   */
  async function sign(row: AdvisoryContract) {
    const ok = await confirm({
      title: `توقيع العقد ${row.contract_number}؟`,
      message: `«${row.title}» — تنتقل مرحلته من «${contractStage(row.stage).label}» إلى «موقّع»، ولن يعيده أي طلب مراجعة لاحق إلى «قيد المراجعة». يمكن تصحيح المرحلة من تعديل العقد.`,
      confirmLabel: 'توقيع العقد',
      tone: 'primary',
    })
    if (!ok) return

    router.post(`/advisory/contracts/${row.id}/sign`, {}, {
      preserveScroll: true,
      onError: reportError,
    })
  }

  const tabs = [
    { value: '', label: 'الكل', count: stageCounts.all ?? 0 },
    ...stages.map((s) => ({ value: s.value, label: s.name, count: stageCounts[s.value] ?? 0 })),
  ]

  const activeChips = [
    filters.search ? { key: 'search', label: `بحث: «${filters.search}»`, clear: () => { resetSearchInput(); apply({ search: null }) } } : null,
    filters.stage ? { key: 'stage', label: `المرحلة: ${contractStage(filters.stage).label}`, clear: () => apply({ stage: null }) } : null,
    filters.client_id ? { key: 'client_id', label: `الشركة: ${clientFilter ?? '—'}`, clear: () => apply({ client_id: null }) } : null,
    filters.type ? { key: 'type', label: `النوع: ${type.label(filters.type)}`, clear: () => apply({ type: null }) } : null,
    filters.window ? { key: 'window', label: CONTRACT_WINDOWS.find((w) => w.value === filters.window)?.label ?? '', clear: () => apply({ window: null }) } : null,
  ].filter(Boolean) as { key: string; label: string; clear: () => void }[]

  const hasFilters = activeChips.length > 0
  const isEmpty    = contracts.data.length === 0

  return (
    <AppLayout>
      <Head title="عقود الشركات" />
      <PageShell>
        <Breadcrumb items={[{ label: 'الرئيسية', href: '/dashboard' }, { label: 'عقود الشركات' }]} />
        <PageHead
          icon={<FileCheck className="size-6" />}
          title="عقود الشركات"
          subtitle="أرشيف عقود الشركات العميلة ومواعيد انتهائها وتجديدها — لا عقود أتعاب المكتب"
          actions={
            canCreate && (
              <Link href="/advisory/contracts/create" className={BTN.primary}>
                <Plus className="size-4" />
                تسجيل عقد
              </Link>
            )
          }
        />

        <motion.div variants={STACK} initial="initial" animate="animate" className="space-y-4">
          {/* ── The four questions, each a filter ── */}
          <motion.div variants={RISE} className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat
              icon={<Layers className="size-[18px]" />}
              label="إجمالي العقود"
              value={stats.total}
              tone={T.neutral}
              active={!hasFilters}
              onClick={clearAll}
            />
            <Stat
              icon={<AlarmClock className="size-[18px]" />}
              label="تنتهي خلال 30 يوماً"
              value={stats.expiring}
              tone={T.warning}
              active={filters.window === '30'}
              onClick={() => apply({ window: filters.window === '30' ? null : '30', stage: null })}
            />
            <Stat
              icon={<RefreshCw className="size-[18px]" />}
              label="حان موعد تجديدها"
              value={stats.renewing}
              tone={T.gold}
              active={false}
              onClick={() => apply({ window: '30', stage: null })}
            />
            <Stat
              icon={<Archive className="size-[18px]" />}
              label="منتهية"
              value={stats.expired}
              tone={T.danger}
              active={filters.stage === 'expired'}
              onClick={() => apply({ stage: filters.stage === 'expired' ? null : 'expired' })}
            />
          </motion.div>

          {/* ── Toolbar ── */}
          <motion.div variants={RISE} className={CARD_SOFT}>
            <div className="flex flex-wrap items-center gap-2 border-b border-[#eef1f6] p-3">
              <div role="tablist" aria-label="تصفية حسب المرحلة" className="flex flex-wrap gap-1.5">
                {tabs.map((tab) => {
                  const on = (filters.stage ?? '') === tab.value
                  return (
                    <button
                      key={tab.value || 'all'}
                      type="button"
                      role="tab"
                      aria-selected={on}
                      onClick={() => apply({ stage: tab.value || null })}
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-bold transition-colors',
                        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1e2f54]/30',
                        on ? 'bg-[#1e2f54] text-white' : 'text-[#5b6677] hover:bg-[#eef1f6] hover:text-[#1e2f54]',
                      )}
                    >
                      {tab.label}
                      <span dir="ltr" className={cn('rounded-full px-1.5 text-[11px] font-bold tabular-nums',
                        on ? 'bg-white/15 text-white' : 'bg-[#eef1f6] text-[#5b6677]')}>
                        {tab.count}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 p-3">
              <div className="relative min-w-[240px] flex-1">
                <Search className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-[#8a94a6]" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="ابحث برقم العقد أو عنوانه أو الطرف الآخر أو الشركة…"
                  aria-label="بحث في العقود"
                  className={cn(CONTROL, 'w-full pe-9 ps-9')}
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => { resetSearchInput(); apply({ search: null }) }}
                    aria-label="مسح البحث"
                    className="absolute left-2.5 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-md text-[#8a94a6] hover:bg-[#eef1f6]"
                  >
                    <X className="size-3.5" />
                  </button>
                )}
              </div>

              <select
                value={filters.type ?? ''}
                onChange={(e) => apply({ type: e.target.value || null })}
                aria-label="تصفية حسب نوع العقد"
                className={CONTROL}
              >
                <option value="">كل الأنواع</option>
                {type.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>

              <select
                value={filters.window ?? ''}
                onChange={(e) => apply({ window: e.target.value || null })}
                aria-label="تصفية حسب قرب الانتهاء"
                className={CONTROL}
              >
                <option value="">أي موعد</option>
                {CONTRACT_WINDOWS.map((w) => <option key={w.value} value={w.value}>{w.label}</option>)}
              </select>

              <div className="ms-auto flex items-center gap-2">
                <select
                  value={filters.sort}
                  onChange={(e) => apply({ sort: e.target.value })}
                  aria-label="ترتيب العقود"
                  className={CONTROL}
                >
                  {CONTRACT_SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                </select>
                <button
                  type="button"
                  onClick={() => apply({ dir: filters.dir === 'asc' ? 'desc' : 'asc' })}
                  aria-label={filters.dir === 'asc' ? 'ترتيب تنازلي' : 'ترتيب تصاعدي'}
                  className="grid size-10 place-items-center rounded-lg border border-[#e3e8f0] bg-white text-[#5b6677] transition-colors hover:bg-[#f4f6fa]"
                >
                  {filters.dir === 'asc' ? <ArrowUp className="size-4" /> : <ArrowDown className="size-4" />}
                </button>
              </div>
            </div>

            {hasFilters && (
              <div className="flex flex-wrap items-center gap-2 border-t border-[#eef1f6] p-3">
                {activeChips.map((chip) => (
                  <span key={chip.key} className="inline-flex items-center gap-1.5 rounded-full bg-[#eef1f6] px-2.5 py-1 text-[12px] font-semibold text-[#5b6677]">
                    {chip.label}
                    <button type="button" onClick={chip.clear} aria-label={`إزالة ${chip.label}`} className="text-[#8a94a6] hover:text-[#1e2f54]">
                      <X className="size-3" />
                    </button>
                  </span>
                ))}
                <button type="button" onClick={clearAll} className="text-[12px] font-bold text-[#27406f] hover:text-[#b8902a]">
                  مسح الكل
                </button>
              </div>
            )}
          </motion.div>

          {/* ── Table ── */}
          <motion.div variants={FADE} className={cn(CARD, 'overflow-hidden')}>
            {isEmpty ? (
              hasFilters ? (
                <div className="px-6">
                  <Empty
                    icon={<SearchX className="size-7" />}
                    title={filters.search ? `لا نتائج لـ «${filters.search}»` : 'لا عقود مطابقة'}
                    description="لم يطابق أي عقد عوامل التصفية الحالية. جرّب توسيع نطاق البحث أو مسح المرشّحات."
                  />
                  <div className="flex justify-center pb-10">
                    <button type="button" onClick={clearAll} className={BTN.ghost}>
                      <X className="size-4" />
                      مسح كل عوامل التصفية
                    </button>
                  </div>
                </div>
              ) : (
                <div className="px-6">
                  <Empty
                    icon={<FileCheck className="size-7" />}
                    title="لا عقود مسجّلة بعد"
                    description="سجّل عقود الشركة العميلة ليتابع النظام مواعيد انتهائها وتجديدها، ويجمع تاريخ مراجعاتها في مكان واحد."
                  />
                  {canCreate && (
                    <div className="flex justify-center pb-10">
                      <Link href="/advisory/contracts/create" className={BTN.gold}>
                        <Plus className="size-4" />
                        تسجيل عقد جديد
                      </Link>
                    </div>
                  )}
                </div>
              )
            ) : (
              <>
                <div
                  className={cn('overflow-x-auto transition-opacity', fetching && 'pointer-events-none opacity-55')}
                  aria-busy={fetching}
                >
                  <table className="w-full text-right">
                    <thead>
                      <tr className="border-b border-[#e3e8f0] bg-[#f7f9fc] text-[12px] text-[#8a94a6]">
                        <th scope="col" className="px-5 py-3 font-semibold">العقد</th>
                        <th scope="col" className="px-5 py-3 font-semibold">الشركة</th>
                        <th scope="col" className="px-5 py-3 font-semibold">النوع</th>
                        <th scope="col" className="px-5 py-3 font-semibold">الطرف الآخر</th>
                        <th scope="col" className="px-5 py-3 font-semibold">المرحلة</th>
                        <th scope="col" className="px-5 py-3 font-semibold">الانتهاء</th>
                        <th scope="col" className="px-5 py-3 font-semibold">المراجعات</th>
                        <th scope="col" className="px-5 py-3 font-semibold"><span className="sr-only">إجراءات</span></th>
                      </tr>
                    </thead>
                    <tbody>
                      {contracts.data.map((row) => {
                        const stage  = contractStage(row.stage)
                        const expiry = contractExpiryRisk(row.end_date, row.stage)
                        const can    = row.can

                        const menu: MenuAction[] = [
                          ...(can?.archive
                            ? [{
                                key: 'archive',
                                label: 'أرشفة العقد',
                                icon: <Archive className="size-4" />,
                                danger: true,
                                onSelect: () => void archive(row),
                              }]
                            : []),
                        ]

                        return (
                          <tr
                            key={row.id}
                            onClick={() => router.visit(`/advisory/contracts/${row.id}`)}
                            className={cn(
                              'cursor-pointer border-b border-[#eef1f6] transition-colors last:border-0 hover:bg-[#f9fbfd]',
                              expiry.risk === 'overdue' && 'bg-[#fbe7e7]/25',
                            )}
                          >
                            <td className="px-5 py-3.5">
                              <Link
                                href={`/advisory/contracts/${row.id}`}
                                onClick={(e) => e.stopPropagation()}
                                dir="ltr"
                                className="block text-right font-mono text-[12.5px] font-bold text-[#27406f]"
                              >
                                {row.contract_number}
                              </Link>
                              <Link
                                href={`/advisory/contracts/${row.id}`}
                                onClick={(e) => e.stopPropagation()}
                                className="mt-0.5 block max-w-[280px] truncate text-[13.5px] font-semibold text-[#16233f]"
                              >
                                {row.title}
                              </Link>
                            </td>
                            <td className="px-5 py-3.5 text-[13px] text-[#5b6677]">
                              <span className="inline-flex items-center gap-1.5">
                                <Building2 className="size-3.5 shrink-0 text-[#8a94a6]" />
                                {clientLabel(row.client)}
                              </span>
                            </td>
                            <td className="px-5 py-3.5">
                              {row.type ? (
                                <span className={cn('inline-flex items-center rounded-full px-2.5 py-1 text-[12px] font-bold', type.tone(row.type))}>
                                  {type.label(row.type)}
                                </span>
                              ) : (
                                <span className="text-[12.5px] text-[#8a94a6]">غير مصنّف</span>
                              )}
                            </td>
                            <td className="px-5 py-3.5 text-[13px] text-[#5b6677]">{row.counterparty || '—'}</td>
                            <td className="px-5 py-3.5"><Badge tone={stage.tone}>{stage.label}</Badge></td>
                            <td className="px-5 py-3.5">
                              {row.end_date ? (
                                <>
                                  <span dir="ltr" className="block text-right text-[13px] tabular-nums text-[#1c2434]">
                                    {fmtCalendar(row.end_date)}
                                  </span>
                                  {expiry.text && (
                                    <span className={cn('mt-0.5 inline-flex rounded-full px-2 py-0.5 text-[11px] font-bold', expiry.tone)}>
                                      {expiry.text}
                                    </span>
                                  )}
                                </>
                              ) : (
                                <span className="text-[12.5px] text-[#8a94a6]">بلا تاريخ انتهاء</span>
                              )}
                            </td>
                            <td className="px-5 py-3.5">
                              <span dir="ltr" className="block text-right text-[13px] tabular-nums text-[#5b6677]">
                                {row.requests_count ?? 0}
                              </span>
                            </td>
                            <td className="px-5 py-3.5">
                              <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                                {/* Rendered only where the server said yes —
                                    `AdvisoryContractStage::acceptsSignature()`
                                    bounds the ability and the POST alike, so
                                    the button and the endpoint cannot drift. */}
                                {can?.sign && (
                                  <button
                                    type="button"
                                    onClick={() => void sign(row)}
                                    aria-label={`توقيع العقد ${row.contract_number}`}
                                    title="تحويل المسوّدة إلى موقّع"
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#1f9d6b]/25 bg-[#e4f6ee] px-2.5 py-1.5 text-[12.5px] font-bold text-[#1f9d6b] transition-colors hover:border-[#1f9d6b]/45 hover:bg-[#d7f0e4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1f9d6b]/40"
                                  >
                                    <Signature className="size-3.5" />
                                    توقيع
                                  </button>
                                )}
                                {can?.update && (
                                  <Link
                                    href={`/advisory/contracts/${row.id}/edit`}
                                    aria-label={`تعديل العقد ${row.contract_number}`}
                                    className="grid size-8 place-items-center rounded-lg border border-transparent text-[#5b6677] transition-colors hover:border-[#e3e8f0] hover:bg-[#f4f6fa] hover:text-[#1e2f54]"
                                  >
                                    <Pencil className="size-4" />
                                  </Link>
                                )}
                                <ActionMenu actions={menu} label={`إجراءات أخرى على العقد ${row.contract_number}`} />
                              </div>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>

                <Pager
                  page={contracts}
                  unitLabel="عقد"
                  perPageOptions={perPageOptions}
                  onPerPage={(n) => apply({ per_page: n })}
                />
              </>
            )}
          </motion.div>
        </motion.div>
      </PageShell>

      {confirmDialog}
    </AppLayout>
  )
}

/** Pipeline figure that doubles as its own filter. */
function Stat({ icon, label, value, tone, active, onClick }: {
  icon: React.ReactNode
  label: string
  value: number
  tone: string
  active?: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        CARD, 'flex items-center gap-3 p-3.5 text-start transition-colors',
        'hover:border-[#cfd6e2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1e2f54]/25',
        active && 'border-[#1e2f54]/35 bg-[#f7f9fc]',
      )}
    >
      <span className={cn('grid size-10 shrink-0 place-items-center rounded-xl', tone)}>{icon}</span>
      <span className="min-w-0">
        <span className="block truncate text-[12px] text-[#8a94a6]">{label}</span>
        <span dir="ltr" className="block text-right text-[22px] font-extrabold leading-tight tabular-nums text-[#16233f]">
          {value}
        </span>
      </span>
    </button>
  )
}
