import { Head, Link, router } from '@inertiajs/react'
import { motion } from 'framer-motion'
import {
  Building2, Search, X, SlidersHorizontal, Users, UserX, AlarmClock, Layers,
  ArrowUpDown, ArrowUp, ArrowDown, SearchX, Briefcase, FolderOpen, UserCog,
  Plus, ArrowLeft, User as UserIcon,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import AppLayout from '@/Layouts/AppLayout'
import { Breadcrumb } from '@/Components/shared/Breadcrumb'
import {
  PageShell, PageHead, Badge, Empty, CARD, CARD_SOFT, BTN, T, STACK, RISE, FADE,
} from '@/Components/shared/DetailKit'
import { ActionMenu, type MenuAction } from '@/Components/ui/ActionMenu'
import { Pager } from '@/Components/ui/DataTable'
import { clientStatus } from '@/lib/clients'
import { clientLabel } from '@/lib/advisory'
import { fmtCalendar } from '@/lib/dates'
import { cn } from '@/lib/utils'
import type { AdvisoryCompanyRow, PaginatedData } from '@/types/models'
import type { PageProps } from '@/types/inertia'

type Option = { value: string; name: string }

interface Filters {
  search:   string | null
  status:   string | null
  city:     string | null
  /** 'no_team' | 'no_contacts' | 'overdue' */
  risk:     string | null
  /** '1' narrows to the companies the viewer is on the legal team of. */
  mine:     string | null
  sort:     string
  dir:      'asc' | 'desc'
  per_page: number
}

interface Props extends PageProps {
  companies:      PaginatedData<AdvisoryCompanyRow>
  filters:        Filters
  cities:         Option[]
  stats:          { total: number; noTeam: number; noContacts: number; overdue: number }
  perPageOptions: number[]
  canCreate:      boolean
}

const SEARCH_DEBOUNCE_MS = 300

const SORTS: { value: string; label: string }[] = [
  { value: 'company_name',        label: 'الاسم التجاري' },
  { value: 'open_requests_count', label: 'الطلبات المفتوحة' },
  { value: 'last_request_at',     label: 'آخر طلب' },
  { value: 'created_at',          label: 'تاريخ الإضافة' },
]

const STATUSES: Option[] = [
  { value: 'active',    name: 'نشط' },
  { value: 'inactive',  name: 'غير نشط' },
  { value: 'suspended', name: 'موقوف' },
]

const RISK_LABEL: Record<string, string> = {
  no_team:     'بلا فريق قانوني',
  no_contacts: 'بلا ممثلين',
  overdue:     'عليها عمل متأخر',
}

const CONTROL =
  'h-10 rounded-lg border border-[#e3e8f0] bg-white px-3 text-sm text-[#1c2434] transition-colors ' +
  'focus:border-[#27406f] focus:outline-none focus:ring-2 focus:ring-[#1e2f54]/15'

export default function AdvisoryCompaniesIndex({
  companies, filters, cities, stats, perPageOptions, canCreate,
}: Props) {
  const [search, setSearch] = useState(filters.search ?? '')
  const [fetching, setFetching] = useState(false)

  function apply(next: Partial<Record<keyof Filters, string | number | null>>) {
    const merged = { ...filters, ...next } as Record<string, string | number | null>
    const params: Record<string, string | number> = {}
    for (const [key, value] of Object.entries(merged)) {
      if (value !== null && value !== '') params[key] = value
    }

    router.get('/advisory/companies', params, {
      preserveState: true,
      preserveScroll: true,
      replace: true,
      only: ['companies', 'filters', 'stats'],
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

  function resetSearchInput() {
    lastSearch.current = ''
    setSearch('')
  }

  function clearAll() {
    resetSearchInput()
    router.get('/advisory/companies', {}, { preserveState: true, preserveScroll: true, replace: true })
  }

  const activeChips = [
    filters.search ? { key: 'search', label: `بحث: «${filters.search}»`, clear: () => { resetSearchInput(); apply({ search: null }) } } : null,
    filters.status ? { key: 'status', label: `الحالة: ${clientStatus(filters.status).label}`, clear: () => apply({ status: null }) } : null,
    filters.city   ? { key: 'city',   label: `المدينة: ${cities.find((c) => c.value === filters.city)?.name ?? ''}`, clear: () => apply({ city: null }) } : null,
    filters.risk   ? { key: 'risk',   label: RISK_LABEL[filters.risk] ?? '', clear: () => apply({ risk: null }) } : null,
    filters.mine   ? { key: 'mine',   label: 'شركاتي أنا', clear: () => apply({ mine: null }) } : null,
  ].filter(Boolean) as { key: string; label: string; clear: () => void }[]

  const hasFilters = activeChips.length > 0
  const isEmpty = companies.data.length === 0

  return (
    <AppLayout>
      <Head title="الشركات" />
      <PageShell>
        <Breadcrumb items={[{ label: 'الرئيسية', href: '/dashboard' }, { label: 'الشركات' }]} />

        <PageHead
          icon={<Building2 className="size-6" />}
          title="الشركات"
          subtitle="الملفات القانونية للشركات العميلة — ممثلوها وفريقها القانوني وطلباتها"
          actions={
            canCreate && (
              <Link href="/clients/create" className={BTN.ghost}>
                <Plus className="size-4" />
                عميل جديد
              </Link>
            )
          }
        />

        <motion.div variants={STACK} initial="initial" animate="animate" className="space-y-4">

          {/* ── Stat strip — the two silent failures first ─────────────────── */}
          <motion.div variants={RISE} className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat
              icon={<Layers className="size-[18px]" />}
              label="إجمالي الشركات"
              value={stats.total}
              tone={T.neutral}
              active={!hasFilters}
              onClick={clearAll}
            />
            <Stat
              icon={<UserCog className="size-[18px]" />}
              label="بلا فريق قانوني"
              value={stats.noTeam}
              tone={T.danger}
              active={filters.risk === 'no_team'}
              onClick={() => apply({ risk: filters.risk === 'no_team' ? null : 'no_team' })}
            />
            <Stat
              icon={<UserX className="size-[18px]" />}
              label="بلا ممثلين"
              value={stats.noContacts}
              tone={T.warning}
              active={filters.risk === 'no_contacts'}
              onClick={() => apply({ risk: filters.risk === 'no_contacts' ? null : 'no_contacts' })}
            />
            <Stat
              icon={<AlarmClock className="size-[18px]" />}
              label="عليها عمل متأخر"
              value={stats.overdue}
              tone={T.gold}
              active={filters.risk === 'overdue'}
              onClick={() => apply({ risk: filters.risk === 'overdue' ? null : 'overdue' })}
            />
          </motion.div>

          {/* ── Toolbar ──────────────────────────────────────────────────── */}
          <motion.div variants={RISE} className={CARD_SOFT}>
            <div className="flex flex-wrap items-center gap-3 p-3">
              <div className="relative min-w-[220px] flex-1">
                <Search className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-[#8a94a6]" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  aria-label="البحث في الشركات"
                  placeholder="البحث بالاسم التجاري أو السجل التجاري أو الرقم الضريبي..."
                  className={cn(CONTROL, 'w-full pe-9 pr-9 placeholder:text-[#a8b0be]', '[&::-webkit-search-cancel-button]:appearance-none')}
                />
                {search && (
                  <button
                    type="button"
                    onClick={resetSearchInput}
                    aria-label="مسح البحث"
                    className="absolute left-2.5 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-md text-[#8a94a6] transition-colors hover:bg-[#eef1f6] hover:text-[#1e2f54] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1e2f54]/30"
                  >
                    <X className="size-3.5" />
                  </button>
                )}
              </div>

              <select
                value={filters.status ?? ''}
                onChange={(e) => apply({ status: e.target.value || null })}
                aria-label="تصفية حسب حالة العميل"
                className={CONTROL}
              >
                <option value="">جميع الحالات</option>
                {STATUSES.map((s) => <option key={s.value} value={s.value}>{s.name}</option>)}
              </select>

              <select
                value={filters.city ?? ''}
                onChange={(e) => apply({ city: e.target.value || null })}
                aria-label="تصفية حسب المدينة"
                className={CONTROL}
              >
                <option value="">جميع المدن</option>
                {cities.map((c) => <option key={c.value} value={c.value}>{c.name}</option>)}
              </select>

              <button
                type="button"
                aria-pressed={filters.mine === '1'}
                onClick={() => apply({ mine: filters.mine === '1' ? null : '1' })}
                className={cn(
                  'inline-flex h-10 items-center gap-1.5 rounded-lg border px-3 text-[13px] font-bold transition-colors',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9a227]/40',
                  filters.mine === '1'
                    ? 'border-[#c9a227]/50 bg-[#f6edd2] text-[#b8902a]'
                    : 'border-[#e3e8f0] bg-white text-[#5b6677] hover:border-[#cfd6e2] hover:text-[#1e2f54]',
                )}
              >
                <UserIcon className="size-3.5" />
                شركاتي
              </button>

              <div className="ms-auto flex items-center gap-1.5">
                <select
                  value={filters.sort}
                  onChange={(e) => apply({ sort: e.target.value })}
                  aria-label="ترتيب حسب"
                  className={CONTROL}
                >
                  {SORTS.map((s) => <option key={s.value} value={s.value}>ترتيب: {s.label}</option>)}
                </select>
                <button
                  type="button"
                  onClick={() => apply({ dir: filters.dir === 'asc' ? 'desc' : 'asc' })}
                  aria-label={filters.dir === 'asc' ? 'الترتيب تصاعدي — اضغط للتنازلي' : 'الترتيب تنازلي — اضغط للتصاعدي'}
                  className="grid size-10 shrink-0 place-items-center rounded-lg border border-[#e3e8f0] bg-white text-[#5b6677] transition-colors hover:border-[#cfd6e2] hover:text-[#1e2f54] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1e2f54]/30"
                >
                  {filters.dir === 'asc' ? <ArrowUp className="size-4" /> : <ArrowDown className="size-4" />}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#eef1f6] px-3 py-2.5">
              <div className="flex flex-wrap items-center gap-2">
                {hasFilters ? (
                  <>
                    <SlidersHorizontal className="size-3.5 text-[#8a94a6]" />
                    {activeChips.map((chip) => (
                      <button
                        key={chip.key}
                        type="button"
                        onClick={chip.clear}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#eef1f6] px-2.5 py-1 text-[12px] font-semibold text-[#5b6677] transition-colors hover:bg-[#e3e8f0] hover:text-[#1e2f54] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1e2f54]/30"
                      >
                        {chip.label}
                        <X className="size-3" />
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={clearAll}
                      className="rounded px-1.5 text-[12px] font-semibold text-[#b8902a] underline-offset-4 transition-colors hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9a227]/40"
                    >
                      مسح الكل
                    </button>
                  </>
                ) : (
                  <span className="text-[12.5px] text-[#8a94a6]">لا توجد عوامل تصفية مطبّقة</span>
                )}
              </div>

              <span className="inline-flex items-center gap-1.5 text-[12.5px] text-[#5b6677]">
                <ArrowUpDown className="size-3.5 text-[#a8b0be]" />
                {SORTS.find((s) => s.value === filters.sort)?.label}
                {filters.dir === 'asc' ? ' — تصاعدي' : ' — تنازلي'}
              </span>
            </div>
          </motion.div>

          {/* ── Table ────────────────────────────────────────────────────── */}
          <motion.div variants={FADE} className={cn(CARD, 'overflow-hidden')}>
            {isEmpty ? (
              hasFilters ? (
                <div className="px-6">
                  <Empty
                    icon={<SearchX className="size-7" />}
                    title={filters.search ? `لا نتائج لـ «${filters.search}»` : 'لا توجد شركات مطابقة'}
                    description="لم تطابق أي شركة عوامل التصفية الحالية. جرّب توسيع نطاق البحث أو مسح المرشّحات."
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
                    icon={<Building2 className="size-7" />}
                    title="لا توجد شركات بعد"
                    description="الملف القانوني يُفتح لكل عميل من نوع «شركة». أضف عميلاً بنوع شركة ليظهر هنا بملفه."
                  />
                  {canCreate && (
                    <div className="flex justify-center pb-10">
                      <Link href="/clients/create" className={BTN.gold}>
                        <Plus className="size-4" />
                        إضافة عميل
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
                        <th scope="col" className="px-5 py-3 font-semibold">الشركة</th>
                        <th scope="col" className="px-3 py-3 font-semibold">الممثل الرئيسي</th>
                        <th scope="col" className="px-3 py-3 font-semibold">الفريق القانوني</th>
                        <th scope="col" className="px-3 py-3 font-semibold">طلبات مفتوحة</th>
                        <th scope="col" className="px-3 py-3 font-semibold">متأخرة</th>
                        <th scope="col" className="px-3 py-3 font-semibold">آخر طلب</th>
                        <th scope="col" className="px-3 py-3 font-semibold">الحالة</th>
                        <th scope="col" className="px-5 py-3 font-semibold">
                          <span className="sr-only">إجراءات</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {companies.data.map((company) => {
                        const status  = clientStatus(company.status)
                        const primary = company.contacts?.[0]
                        const href    = `/advisory/companies/${company.id}`

                        const menu: MenuAction[] = [
                          {
                            key: 'admin',
                            label: 'الملف الإداري للعميل',
                            icon: <FolderOpen className="size-4" />,
                            onSelect: () => router.visit(`/clients/${company.id}`),
                          },
                          {
                            key: 'request',
                            label: 'تسجيل طلب لهذه الشركة',
                            icon: <Briefcase className="size-4" />,
                            onSelect: () => router.visit(`/advisory/requests/create?client_id=${company.id}`),
                          },
                        ]

                        return (
                          <tr
                            key={company.id}
                            onClick={() => router.visit(href)}
                            className={cn(
                              'cursor-pointer border-b border-[#eef1f6] transition-colors last:border-0 hover:bg-[#f9fbfd]',
                              company.overdue_requests_count > 0 && 'bg-[#fbe7e7]/25',
                            )}
                          >
                            <td className="px-5 py-3.5">
                              <div className="flex items-start gap-2.5">
                                <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-[#f6edd2] text-[#b8902a]">
                                  <Building2 className="size-4" />
                                </span>
                                <div className="min-w-0">
                                  <Link
                                    href={href}
                                    onClick={(e) => e.stopPropagation()}
                                    className="block max-w-[280px] truncate rounded text-[14px] font-semibold text-[#1c2434] transition-colors hover:text-[#b8902a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9a227]/45"
                                  >
                                    {clientLabel(company)}
                                  </Link>
                                  <span className="mt-0.5 block max-w-[280px] truncate text-[11.5px] text-[#a8b0be]">
                                    {company.commercial_reg
                                      ? <span dir="ltr" className="font-mono">{company.commercial_reg}</span>
                                      : 'بلا سجل تجاري'}
                                  </span>
                                </div>
                              </div>
                            </td>

                            <td className="px-3 py-3.5">
                              {primary ? (
                                <>
                                  <span className="block max-w-[160px] truncate text-[13px] font-medium text-[#1c2434]">{primary.name}</span>
                                  <span className="block max-w-[160px] truncate text-[11.5px] text-[#a8b0be]">{primary.position ?? '—'}</span>
                                </>
                              ) : (
                                <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-bold', T.warning)}>
                                  <UserX className="size-3.5" />
                                  لا يوجد ممثل
                                </span>
                              )}
                            </td>

                            <td className="whitespace-nowrap px-3 py-3.5">
                              {company.legal_team_count > 0 ? (
                                <span className="inline-flex items-center gap-1.5 text-[13px] text-[#1c2434]">
                                  <Users className="size-3.5 text-[#8a94a6]" />
                                  <span dir="ltr" className="tabular-nums font-semibold">{company.legal_team_count}</span>
                                  عضو
                                </span>
                              ) : (
                                <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-bold', T.danger)}>
                                  <UserCog className="size-3.5" />
                                  بلا فريق
                                </span>
                              )}
                            </td>

                            <td className="whitespace-nowrap px-3 py-3.5">
                              <span dir="ltr" className="block text-right text-[14px] font-bold tabular-nums text-[#1c2434]">
                                {company.open_requests_count || <span className="font-normal text-[#c2c9d6]">—</span>}
                              </span>
                            </td>

                            <td className="whitespace-nowrap px-3 py-3.5">
                              {company.overdue_requests_count > 0 ? (
                                <span dir="ltr" className="block text-right text-[14px] font-bold tabular-nums text-[#d24a4a]">
                                  {company.overdue_requests_count}
                                </span>
                              ) : (
                                <span className="text-[#c2c9d6]">—</span>
                              )}
                            </td>

                            <td className="whitespace-nowrap px-3 py-3.5">
                              {company.last_request_at ? (
                                <span dir="ltr" className="block text-right text-[13px] tabular-nums text-[#5b6677]">
                                  {fmtCalendar(company.last_request_at, { year: 'numeric', month: 'short', day: 'numeric' })}
                                </span>
                              ) : (
                                <span className="text-[12.5px] italic text-[#a8b0be]">لا نشاط</span>
                              )}
                            </td>

                            <td className="whitespace-nowrap px-3 py-3.5">
                              <Badge tone={status.tone}>{status.label}</Badge>
                            </td>

                            <td className="px-5 py-3.5">
                              <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                                <Link
                                  href={href}
                                  aria-label={`فتح الملف القانوني لـ ${clientLabel(company)}`}
                                  title="فتح الملف القانوني"
                                  className="grid size-8 place-items-center rounded-lg border border-transparent text-[#5b6677] transition-colors hover:border-[#e3e8f0] hover:bg-[#f7f9fc] hover:text-[#1e2f54] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1e2f54]/30"
                                >
                                  <ArrowLeft className="size-4" />
                                </Link>
                                <ActionMenu actions={menu} label={`إجراءات أخرى على ${clientLabel(company)}`} />
                              </div>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>

                <Pager
                  page={companies}
                  unitLabel="شركة"
                  perPageOptions={perPageOptions}
                  onPerPage={(n) => apply({ per_page: n })}
                />
              </>
            )}
          </motion.div>
        </motion.div>
      </PageShell>
    </AppLayout>
  )
}

/* ── Local primitives ──────────────────────────────────────────────────── */

/** Portfolio figure that doubles as its own filter. */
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
