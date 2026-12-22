import { Head, Link, router } from '@inertiajs/react'
import { motion } from 'framer-motion'
import {
  CalendarClock, Plus, Search, X, Layers, AlarmClock, CalendarDays, UserCog,
  ArrowUp, ArrowDown, SearchX, Pencil, Building2, Check, Ban, RefreshCw, FileCheck,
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
  obligationStatus, obligationDueRisk, recurrenceLabel, clientLabel,
  OBLIGATION_BUCKETS, OBLIGATION_SORTS,
} from '@/lib/advisory'
import { fmtCalendar } from '@/lib/dates'
import { reportError } from '@/lib/reportError'
import { cn } from '@/lib/utils'
import type { Obligation, PaginatedData } from '@/types/models'
import type { PageProps } from '@/types/inertia'

interface Filters {
  search:      string | null
  bucket:      string | null
  client_id:   string | null
  type:        string | null
  responsible: string | null
  /** Set by a reminder notification's link — narrows to exactly one row. */
  focus:       string | null
  sort:        string
  dir:         'asc' | 'desc'
  per_page:    number
}

interface Props extends PageProps {
  obligations:    PaginatedData<Obligation>
  filters:        Filters
  clientFilter?:  string | null
  bucketCounts:   Record<string, number>
  stats:          { live: number; overdue: number; thisWeek: number; noOwner: number }
  perPageOptions: number[]
  canCreate:      boolean
}

const SEARCH_DEBOUNCE_MS = 300

const CONTROL =
  'h-10 rounded-lg border border-[#e3e8f0] bg-white px-3 text-sm text-[#1c2434] transition-colors ' +
  'focus:border-[#27406f] focus:outline-none focus:ring-2 focus:ring-[#1e2f54]/15'

/**
 * The company's standing deadlines (D-13).
 *
 * The tab strip IS the navigation here, and it is by DATE rather than by status:
 * «متأخرة / هذا الأسبوع / هذا الشهر / لاحقاً» is how anyone actually reads a list
 * of deadlines. Status is a column, not a filter — «مفتوح» tells you nothing a
 * date does not tell you better.
 *
 * There is no detail page. A ten-field record's own screen would be a form you
 * cannot edit, so the row carries the two verbs instead.
 */
export default function ObligationsIndex({
  obligations, filters, clientFilter, bucketCounts, stats, perPageOptions, canCreate,
}: Props) {
  const type = useLookup('obligation_type')
  const { confirm, confirmDialog } = useConfirm()

  const [search, setSearch]     = useState(filters.search ?? '')
  const [fetching, setFetching] = useState(false)

  function apply(next: Partial<Record<keyof Filters, string | number | null>>) {
    const merged = { ...filters, ...next } as Record<string, string | number | null>
    const params: Record<string, string | number> = {}
    for (const [key, value] of Object.entries(merged)) {
      if (value !== null && value !== '') params[key] = value
    }

    router.get('/advisory/obligations', params, {
      preserveState: true,
      preserveScroll: true,
      replace: true,
      only: ['obligations', 'filters', 'bucketCounts', 'stats', 'clientFilter'],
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
    router.get('/advisory/obligations', {}, { preserveState: true, preserveScroll: true, replace: true })
  }

  async function complete(row: Obligation) {
    const repeats = row.recurrence !== 'none'
    const ok = await confirm({
      title: `إغلاق الالتزام «${row.title}»؟`,
      message: repeats
        ? `سيُسجَّل منجزاً، وسيفتح النظام دورته التالية تلقائياً محسوبة من تاريخ استحقاقه الحالي (${fmtCalendar(row.due_date)}).`
        : 'سيُسجَّل منجزاً ويخرج من قوائم المتابعة.',
      confirmLabel: 'إغلاق الالتزام',
      tone: 'primary',
    })
    if (!ok) return

    router.post(`/advisory/obligations/${row.id}/complete`, {}, { preserveScroll: true, onError: reportError })
  }

  async function cancel(row: Obligation) {
    const ok = await confirm({
      title: `إلغاء الالتزام «${row.title}»؟`,
      message: 'الإلغاء يعني أن هذا الموعد لم يعد ينطبق. يبقى في السجل ولا يولّد دورة تالية.',
      confirmLabel: 'إلغاء الالتزام',
      tone: 'danger',
    })
    if (!ok) return

    router.post(`/advisory/obligations/${row.id}/cancel`, {}, { preserveScroll: true, onError: reportError })
  }

  const activeChips = [
    filters.focus ? { key: 'focus', label: 'التزام محدَّد', clear: () => apply({ focus: null }) } : null,
    filters.search ? { key: 'search', label: `بحث: «${filters.search}»`, clear: () => { resetSearchInput(); apply({ search: null }) } } : null,
    filters.client_id ? { key: 'client_id', label: `الشركة: ${clientFilter ?? '—'}`, clear: () => apply({ client_id: null }) } : null,
    filters.type ? { key: 'type', label: `النوع: ${type.label(filters.type)}`, clear: () => apply({ type: null }) } : null,
    filters.responsible === 'none' ? { key: 'responsible', label: 'بلا مسؤول', clear: () => apply({ responsible: null }) } : null,
  ].filter(Boolean) as { key: string; label: string; clear: () => void }[]

  const hasFilters = activeChips.length > 0 || filters.bucket !== null
  const isEmpty    = obligations.data.length === 0

  return (
    <AppLayout>
      <Head title="الالتزامات" />
      <PageShell>
        <Breadcrumb items={[{ label: 'الرئيسية', href: '/dashboard' }, { label: 'الالتزامات' }]} />
        <PageHead
          icon={<CalendarClock className="size-6" />}
          title="الالتزامات"
          subtitle="مواعيد الشركات النظامية — تجديد رخصة، رد على جهة، اجتماع دوري — مرتّبة بالأقرب استحقاقاً"
          actions={
            canCreate && (
              <Link href="/advisory/obligations/create" className={BTN.primary}>
                <Plus className="size-4" />
                التزام جديد
              </Link>
            )
          }
        />

        <motion.div variants={STACK} initial="initial" animate="animate" className="space-y-4">
          <motion.div variants={RISE} className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat icon={<Layers className="size-[18px]" />} label="التزامات قائمة" value={stats.live}
              tone={T.neutral} active={!hasFilters} onClick={clearAll} />
            <Stat icon={<AlarmClock className="size-[18px]" />} label="متأخرة" value={stats.overdue}
              tone={T.danger} active={filters.bucket === 'overdue'}
              onClick={() => apply({ bucket: filters.bucket === 'overdue' ? null : 'overdue' })} />
            <Stat icon={<CalendarDays className="size-[18px]" />} label="تستحق هذا الأسبوع" value={stats.thisWeek}
              tone={T.gold} active={filters.bucket === 'week'}
              onClick={() => apply({ bucket: filters.bucket === 'week' ? null : 'week' })} />
            {/* An obligation nobody owns is invisible to every scope-'own' user
                — the same silent gap D-04 built three layers around. */}
            <Stat icon={<UserCog className="size-[18px]" />} label="بلا مسؤول" value={stats.noOwner}
              tone={T.warning} active={filters.responsible === 'none'}
              onClick={() => apply({ responsible: filters.responsible === 'none' ? null : 'none' })} />
          </motion.div>

          <motion.div variants={RISE} className={CARD_SOFT}>
            <div className="flex flex-wrap items-center gap-2 border-b border-[#eef1f6] p-3">
              <div role="tablist" aria-label="تصفية حسب موعد الاستحقاق" className="flex flex-wrap gap-1.5">
                {OBLIGATION_BUCKETS.map((tab) => {
                  const on    = (filters.bucket ?? null) === tab.value
                  const count = bucketCounts[tab.value ?? 'all'] ?? 0
                  return (
                    <button
                      key={tab.value ?? 'all'}
                      type="button"
                      role="tab"
                      aria-selected={on}
                      onClick={() => apply({ bucket: tab.value })}
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-bold transition-colors',
                        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1e2f54]/30',
                        on ? 'bg-[#1e2f54] text-white' : 'text-[#5b6677] hover:bg-[#eef1f6] hover:text-[#1e2f54]',
                      )}
                    >
                      {tab.label}
                      <span dir="ltr" className={cn('rounded-full px-1.5 text-[11px] font-bold tabular-nums',
                        on ? 'bg-white/15 text-white' : 'bg-[#eef1f6] text-[#5b6677]')}>
                        {count}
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
                  placeholder="ابحث بعنوان الالتزام أو اسم الشركة…"
                  aria-label="بحث في الالتزامات"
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
                aria-label="تصفية حسب نوع الالتزام"
                className={CONTROL}
              >
                <option value="">كل الأنواع</option>
                {type.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>

              <div className="ms-auto flex items-center gap-2">
                <select
                  value={filters.sort}
                  onChange={(e) => apply({ sort: e.target.value })}
                  aria-label="ترتيب الالتزامات"
                  className={CONTROL}
                >
                  {OBLIGATION_SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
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

            {activeChips.length > 0 && (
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

          <motion.div variants={FADE} className={cn(CARD, 'overflow-hidden')}>
            {isEmpty ? (
              hasFilters ? (
                <div className="px-6">
                  <Empty
                    icon={<SearchX className="size-7" />}
                    title="لا التزامات في هذا القسم"
                    description="لم يطابق أي التزام عوامل التصفية الحالية. جرّب قسماً آخر أو امسح المرشّحات."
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
                    icon={<CalendarClock className="size-7" />}
                    title="لا التزامات مسجّلة بعد"
                    description="سجّل مواعيد الشركة النظامية — تجديد رخصة، رد على جهة، اجتماع دوري — ليتابعها النظام ويذكّر بها قبل موعدها."
                  />
                  {canCreate && (
                    <div className="flex justify-center pb-10">
                      <Link href="/advisory/obligations/create" className={BTN.gold}>
                        <Plus className="size-4" />
                        تسجيل التزام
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
                        <th scope="col" className="px-5 py-3 font-semibold">الالتزام</th>
                        <th scope="col" className="px-5 py-3 font-semibold">الشركة</th>
                        <th scope="col" className="px-5 py-3 font-semibold">النوع</th>
                        <th scope="col" className="px-5 py-3 font-semibold">الاستحقاق</th>
                        <th scope="col" className="px-5 py-3 font-semibold">المسؤول</th>
                        <th scope="col" className="px-5 py-3 font-semibold">التكرار</th>
                        <th scope="col" className="px-5 py-3 font-semibold">الحالة</th>
                        <th scope="col" className="px-5 py-3 font-semibold"><span className="sr-only">إجراءات</span></th>
                      </tr>
                    </thead>
                    <tbody>
                      {obligations.data.map((row) => {
                        const due    = obligationDueRisk(row.due_date, row.status)
                        const status = obligationStatus(row.status)
                        const can    = row.can

                        const menu: MenuAction[] = [
                          ...(can?.cancel
                            ? [{ key: 'cancel', label: 'إلغاء الالتزام', icon: <Ban className="size-4" />, danger: true, onSelect: () => void cancel(row) }]
                            : []),
                        ]

                        return (
                          <tr
                            key={row.id}
                            className={cn(
                              'border-b border-[#eef1f6] transition-colors last:border-0 hover:bg-[#f9fbfd]',
                              due.risk === 'overdue' && 'bg-[#fbe7e7]/25',
                            )}
                          >
                            <td className="px-5 py-3.5">
                              {/* The list stays the working screen; the record
                                  page holds what a row cannot — notes, the
                                  reminder window, the recurrence horizon and the
                                  audit trail. Gated on `view` rather than
                                  assumed from `viewAny`: a role can hold one
                                  without the other. */}
                              {can?.view ? (
                                <Link
                                  href={`/advisory/obligations/${row.id}`}
                                  className="block max-w-[280px] truncate rounded text-[13.5px] font-semibold text-[#16233f] transition-colors hover:text-[#b8902a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9a227]/45"
                                >
                                  {row.title}
                                </Link>
                              ) : (
                                <span className="block max-w-[280px] truncate text-[13.5px] font-semibold text-[#16233f]">
                                  {row.title}
                                </span>
                              )}
                              {row.contract && (
                                <span className="mt-0.5 inline-flex items-center gap-1 text-[11.5px] text-[#8a94a6]">
                                  <FileCheck className="size-3" />
                                  <span dir="ltr" className="font-mono">{row.contract.contract_number}</span>
                                </span>
                              )}
                            </td>
                            <td className="px-5 py-3.5 text-[13px] text-[#5b6677]">
                              <span className="inline-flex items-center gap-1.5">
                                <Building2 className="size-3.5 shrink-0 text-[#8a94a6]" />
                                {clientLabel(row.client)}
                              </span>
                            </td>
                            <td className="px-5 py-3.5">
                              <span className={cn('inline-flex items-center rounded-full px-2.5 py-1 text-[12px] font-bold', type.tone(row.type))}>
                                {type.label(row.type)}
                              </span>
                            </td>
                            <td className="px-5 py-3.5">
                              <span dir="ltr" className="block text-right text-[13px] tabular-nums text-[#1c2434]">
                                {fmtCalendar(row.due_date)}
                              </span>
                              {due.text && (
                                <span className={cn('mt-0.5 inline-flex rounded-full px-2 py-0.5 text-[11px] font-bold', due.tone)}>
                                  {due.text}
                                </span>
                              )}
                            </td>
                            <td className="px-5 py-3.5 text-[13px] text-[#5b6677]">
                              {row.responsible?.name ?? <span className="text-[#c9a227]">بلا مسؤول</span>}
                            </td>
                            <td className="px-5 py-3.5 text-[12.5px] text-[#5b6677]">
                              {row.recurrence !== 'none' ? (
                                <span className="inline-flex items-center gap-1">
                                  <RefreshCw className="size-3 text-[#8a94a6]" />
                                  {recurrenceLabel(row.recurrence)}
                                </span>
                              ) : '—'}
                            </td>
                            <td className="px-5 py-3.5"><Badge tone={status.tone}>{status.label}</Badge></td>
                            <td className="px-5 py-3.5">
                              <div className="flex items-center justify-end gap-1">
                                {can?.complete && (
                                  <button
                                    type="button"
                                    onClick={() => void complete(row)}
                                    aria-label={`إغلاق الالتزام ${row.title}`}
                                    className="grid size-8 place-items-center rounded-lg border border-transparent text-[#2f9e6f] transition-colors hover:border-[#e3e8f0] hover:bg-[#eaf7f1]"
                                  >
                                    <Check className="size-4" />
                                  </button>
                                )}
                                {can?.update && (
                                  <Link
                                    href={`/advisory/obligations/${row.id}/edit`}
                                    aria-label={`تعديل الالتزام ${row.title}`}
                                    className="grid size-8 place-items-center rounded-lg border border-transparent text-[#5b6677] transition-colors hover:border-[#e3e8f0] hover:bg-[#f4f6fa] hover:text-[#1e2f54]"
                                  >
                                    <Pencil className="size-4" />
                                  </Link>
                                )}
                                <ActionMenu actions={menu} label={`إجراءات أخرى على ${row.title}`} />
                              </div>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>

                <Pager
                  page={obligations}
                  unitLabel="التزام"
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
