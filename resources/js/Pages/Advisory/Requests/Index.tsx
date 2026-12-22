import { Head, Link, router, usePage } from '@inertiajs/react'
import { motion } from 'framer-motion'
import {
  Briefcase, Plus, Search, X, SlidersHorizontal, Inbox, AlarmClock, Stamp,
  Layers, UserPlus, Send, Check, Pencil, Ban, Undo2, Building2,
  ArrowUpDown, ArrowUp, ArrowDown, SearchX, ClipboardList, User as UserIcon,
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
import { AssignRequestDialog, type AssignTarget } from '@/Components/advisory/AssignRequestDialog'
import { RejectRequestDialog, type RejectTarget } from '@/Components/advisory/RejectRequestDialog'
import { useLookup } from '@/lib/lookups'
import { requestStatus, requestDueRisk, isRequestFinal, REQUEST_SORTS, DUE_WINDOWS } from '@/lib/advisory'
import { fmtCalendar, DUE_TEXT_TONE } from '@/lib/dates'
import { reportError } from '@/lib/reportError'
import { cn } from '@/lib/utils'
import type { LegalRequest, PaginatedData, User } from '@/types/models'
import type { PageProps } from '@/types/inertia'

type Option = { value: string; name: string }

interface Filters {
  search:      string | null
  status:      string | null
  /** Set by a company file or a client page linking into this list. */
  client_id:   string | null
  type:        string | null
  priority:    string | null
  assigned_to: string | null
  /** '1' restricts to requests nobody owns yet (D-04). */
  unassigned:  string | null
  due:         string | null
  sort:        string
  dir:         'asc' | 'desc'
  per_page:    number
}

interface Props extends PageProps {
  requests:       PaginatedData<LegalRequest>
  filters:        Filters
  /** Empty when the viewer's `advisory.requests.view` scope is `own`. */
  users:          Pick<User, 'id' | 'name'>[]
  statuses:       Option[]
  statusCounts:   Record<string, number>
  stats:          { total: number; unassigned: number; overdue: number; pendingReview: number }
  perPageOptions: number[]
  canCreate:      boolean
  /** Holds `assign` AND can actually see unassigned rows — see the controller. */
  canSeeUnassigned: boolean
  /** Display name behind an active `client_id` filter — null when it is off. */
  clientFilter?:  string | null
}

const SEARCH_DEBOUNCE_MS = 300

const CONTROL =
  'h-10 rounded-lg border border-[#e3e8f0] bg-white px-3 text-sm text-[#1c2434] transition-colors ' +
  'focus:border-[#27406f] focus:outline-none focus:ring-2 focus:ring-[#1e2f54]/15'

export default function AdvisoryRequestsIndex({
  requests, filters, users, statuses, statusCounts, stats, perPageOptions, canCreate, canSeeUnassigned, clientFilter,
}: Props) {
  const type     = useLookup('legal_request_type')
  const priority = useLookup('task_priority')
  const { confirm, confirmDialog } = useConfirm()
  const authUserId = usePage<PageProps>().props.auth.user?.id ?? null

  const [search, setSearch] = useState(filters.search ?? '')
  const [fetching, setFetching] = useState(false)
  const [assignTarget, setAssignTarget] = useState<AssignTarget | null>(null)
  const [rejectTarget, setRejectTarget] = useState<RejectTarget | null>(null)

  /** Push filter state to the server, dropping empties so the URL stays readable. */
  function apply(next: Partial<Record<keyof Filters, string | number | null>>) {
    // `page` is deliberately dropped: any filter change invalidates the offset,
    // and landing on page 7 of a 2-page result set reads as an empty list.
    const merged = { ...filters, ...next } as Record<string, string | number | null>
    const params: Record<string, string | number> = {}
    for (const [key, value] of Object.entries(merged)) {
      if (value !== null && value !== '') params[key] = value
    }

    router.get('/advisory/requests', params, {
      preserveState: true,
      preserveScroll: true,
      replace: true,
      only: ['requests', 'filters', 'statusCounts', 'stats', 'clientFilter'],
    })
  }

  // Dim-on-refetch rather than a skeleton: the rows are already correct-shaped,
  // and swapping them for a skeleton on every keystroke strobes the table.
  useEffect(() => {
    const off = [
      router.on('start', () => setFetching(true)),
      router.on('finish', () => setFetching(false)),
    ]
    return () => off.forEach((fn) => fn())
  }, [])

  // The search term the server already knows about. A ref, not `filters.search`,
  // because a clear-all navigation resolves asynchronously.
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
    router.get('/advisory/requests', {}, { preserveState: true, preserveScroll: true, replace: true })
  }

  function move(row: LegalRequest, status: string) {
    router.post(`/advisory/requests/${row.id}/transition`, { status }, {
      preserveScroll: true,
      onError: reportError,
    })
  }

  async function submitForReview(row: LegalRequest) {
    const ok = await confirm({
      title: `إرسال الطلب ${row.request_number} للمراجعة الداخلية؟`,
      message: 'ينتقل الطلب إلى «بانتظار الاعتماد الداخلي». يمكن لصاحب صلاحية الاعتماد إنجازه أو إعادته إليك بسبب.',
      confirmLabel: 'إرسال للمراجعة',
      tone: 'gold',
    })
    if (ok) move(row, 'under_review')
  }

  async function approve(row: LegalRequest) {
    const ok = await confirm({
      title: `اعتماد الطلب ${row.request_number}؟`,
      message: 'يُسجَّل اسمك وتاريخ الاعتماد على الطلب، وينتقل إلى «منجز».',
      confirmLabel: 'اعتماد وإنجاز',
      tone: 'gold',
    })
    if (ok) move(row, 'completed')
  }

  async function cancel(row: LegalRequest) {
    const ok = await confirm({
      title: `إلغاء الطلب ${row.request_number}؟`,
      message: `«${row.subject}» — الإلغاء حالة نهائية: يبقى الطلب في السجل لكن لا يمكن تعديله أو متابعته بعدها.`,
      confirmLabel: 'إلغاء الطلب',
      tone: 'danger',
    })
    if (ok) move(row, 'cancelled')
  }

  const mine = Boolean(authUserId && filters.assigned_to === authUserId)

  const activeChips = [
    filters.search   ? { key: 'search',   label: `بحث: «${filters.search}»`, clear: () => { resetSearchInput(); apply({ search: null }) } } : null,
    filters.status   ? { key: 'status',   label: `الحالة: ${requestStatus(filters.status).label}`, clear: () => apply({ status: null }) } : null,
    filters.client_id ? { key: 'client_id', label: `العميل: ${clientFilter ?? '—'}`, clear: () => apply({ client_id: null }) } : null,
    filters.type     ? { key: 'type',     label: `النوع: ${type.label(filters.type)}`, clear: () => apply({ type: null }) } : null,
    filters.priority ? { key: 'priority', label: `الأولوية: ${priority.label(filters.priority)}`, clear: () => apply({ priority: null }) } : null,
    filters.due      ? { key: 'due',      label: DUE_WINDOWS.find((d) => d.value === filters.due)?.label ?? '', clear: () => apply({ due: null }) } : null,
    filters.unassigned ? { key: 'unassigned', label: 'غير المُسنَدة فقط', clear: () => apply({ unassigned: null }) } : null,
    filters.assigned_to
      ? {
          key: 'assigned_to',
          label: mine ? 'طلباتي أنا' : `المسؤول: ${users.find((u) => u.id === filters.assigned_to)?.name ?? '—'}`,
          clear: () => apply({ assigned_to: null }),
        }
      : null,
  ].filter(Boolean) as { key: string; label: string; clear: () => void }[]

  const hasFilters = activeChips.length > 0
  const isEmpty = requests.data.length === 0

  const tabs = [
    { value: '', label: 'الكل', count: statusCounts.all ?? 0 },
    ...statuses.map((s) => ({ value: s.value, label: s.name, count: statusCounts[s.value] ?? 0 })),
  ]

  return (
    <AppLayout>
      <Head title="الطلبات القانونية" />
      <PageShell>
        <Breadcrumb items={[{ label: 'الرئيسية', href: '/dashboard' }, { label: 'الطلبات القانونية' }]} />

        <PageHead
          icon={<Briefcase className="size-6" />}
          title="الطلبات القانونية"
          subtitle="طلبات الشركات الواردة للمكتب، مرتّبة من الأحدث تسجيلاً"
          actions={
            canCreate && (
              <Link href="/advisory/requests/create" className={BTN.primary}>
                <Plus className="size-4" />
                طلب جديد
              </Link>
            )
          }
        />

        <motion.div variants={STACK} initial="initial" animate="animate" className="space-y-4">

          {/* ── Stat strip — pipeline health, each one a filter ────────────── */}
          <motion.div variants={RISE} className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat
              icon={<Layers className="size-[18px]" />}
              label="إجمالي الطلبات"
              value={stats.total}
              tone={T.neutral}
              active={!hasFilters}
              onClick={clearAll}
            />
            {canSeeUnassigned ? (
              <Stat
                icon={<Inbox className="size-[18px]" />}
                label="غير مُسنَدة"
                value={stats.unassigned}
                tone={T.danger}
                active={filters.unassigned === '1'}
                onClick={() => apply({ unassigned: filters.unassigned === '1' ? null : '1', status: null, assigned_to: null })}
              />
            ) : (
              <Stat
                icon={<ClipboardList className="size-[18px]" />}
                label="قيد التنفيذ"
                value={statusCounts.in_progress ?? 0}
                tone={T.info}
                active={filters.status === 'in_progress'}
                onClick={() => apply({ status: filters.status === 'in_progress' ? null : 'in_progress' })}
              />
            )}
            <Stat
              icon={<AlarmClock className="size-[18px]" />}
              label="متأخرة عن الاستحقاق"
              value={stats.overdue}
              tone={T.warning}
              active={filters.due === 'overdue'}
              onClick={() => apply({ due: filters.due === 'overdue' ? null : 'overdue', status: null })}
            />
            <Stat
              icon={<Stamp className="size-[18px]" />}
              label="بانتظار الاعتماد الداخلي"
              value={stats.pendingReview}
              tone={T.gold}
              active={filters.status === 'under_review'}
              onClick={() => apply({ status: filters.status === 'under_review' ? null : 'under_review', due: null })}
            />
          </motion.div>

          {/* ── Toolbar ──────────────────────────────────────────────────── */}
          <motion.div variants={RISE} className={CARD_SOFT}>

            {/* Row 1 — scope */}
            <div className="flex flex-wrap items-center gap-2 border-b border-[#eef1f6] p-3">
              <div role="tablist" aria-label="تصفية حسب الحالة" className="flex flex-wrap gap-1.5">
                {tabs.map((tab) => {
                  const on = (filters.status ?? '') === tab.value
                  return (
                    <button
                      key={tab.value || 'all'}
                      type="button"
                      role="tab"
                      aria-selected={on}
                      aria-current={on ? 'page' : undefined}
                      onClick={() => apply({ status: tab.value || null })}
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-bold transition-colors',
                        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1e2f54]/30',
                        on ? 'bg-[#1e2f54] text-white' : 'text-[#5b6677] hover:bg-[#eef1f6] hover:text-[#1e2f54]',
                      )}
                    >
                      {tab.label}
                      <span
                        dir="ltr"
                        className={cn(
                          'rounded-full px-1.5 text-[11px] font-bold tabular-nums',
                          on ? 'bg-white/15 text-white' : 'bg-[#eef1f6] text-[#5b6677]',
                        )}
                      >
                        {tab.count}
                      </span>
                    </button>
                  )
                })}
              </div>

              <div className="ms-auto flex flex-wrap items-center gap-2">
                {canSeeUnassigned && (
                  <button
                    type="button"
                    aria-pressed={filters.unassigned === '1'}
                    onClick={() => apply({ unassigned: filters.unassigned === '1' ? null : '1' })}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[13px] font-bold transition-colors',
                      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d24a4a]/40',
                      filters.unassigned === '1'
                        ? 'border-[#d24a4a]/50 bg-[#fbe7e7] text-[#d24a4a]'
                        : 'border-[#e3e8f0] bg-white text-[#5b6677] hover:border-[#cfd6e2] hover:text-[#1e2f54]',
                    )}
                  >
                    <Inbox className="size-3.5" />
                    غير المُسنَدة
                  </button>
                )}
                {authUserId && users.length > 0 && (
                  <button
                    type="button"
                    aria-pressed={mine}
                    onClick={() => apply({ assigned_to: mine ? null : authUserId, unassigned: null })}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[13px] font-bold transition-colors',
                      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9a227]/40',
                      mine
                        ? 'border-[#c9a227]/50 bg-[#f6edd2] text-[#b8902a]'
                        : 'border-[#e3e8f0] bg-white text-[#5b6677] hover:border-[#cfd6e2] hover:text-[#1e2f54]',
                    )}
                  >
                    <UserIcon className="size-3.5" />
                    طلباتي
                  </button>
                )}
              </div>
            </div>

            {/* Row 2 — refinement */}
            <div className="flex flex-wrap items-center gap-3 p-3">
              <div className="relative min-w-[220px] flex-1">
                <Search className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-[#8a94a6]" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  aria-label="البحث في الطلبات القانونية"
                  placeholder="البحث برقم الطلب أو موضوعه أو اسم الشركة..."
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
                value={filters.type ?? ''}
                onChange={(e) => apply({ type: e.target.value || null })}
                aria-label="تصفية حسب نوع الطلب"
                className={CONTROL}
              >
                <option value="">جميع الأنواع</option>
                {type.options.map((t) => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </select>

              <select
                value={filters.priority ?? ''}
                onChange={(e) => apply({ priority: e.target.value || null })}
                aria-label="تصفية حسب الأولوية"
                className={CONTROL}
              >
                <option value="">جميع الأولويات</option>
                {priority.options.map((p) => (
                  <option key={p.value} value={p.value}>{p.label}</option>
                ))}
              </select>

              <select
                value={filters.due ?? ''}
                onChange={(e) => apply({ due: e.target.value || null })}
                aria-label="تصفية حسب موعد الاستحقاق"
                className={CONTROL}
              >
                <option value="">أي موعد استحقاق</option>
                {DUE_WINDOWS.map((d) => (
                  <option key={d.value} value={d.value}>{d.label}</option>
                ))}
              </select>

              {users.length > 0 && (
                <select
                  value={filters.assigned_to ?? ''}
                  onChange={(e) => apply({ assigned_to: e.target.value || null })}
                  aria-label="تصفية حسب مسؤول التنفيذ"
                  className={CONTROL}
                >
                  <option value="">جميع المسؤولين</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>{u.name}</option>
                  ))}
                </select>
              )}

              <div className="ms-auto flex items-center gap-1.5">
                <select
                  value={filters.sort}
                  onChange={(e) => apply({ sort: e.target.value })}
                  aria-label="ترتيب حسب"
                  className={CONTROL}
                >
                  {REQUEST_SORTS.map((s) => (
                    <option key={s.value} value={s.value}>ترتيب: {s.label}</option>
                  ))}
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

            {/* Row 3 — applied state, made reversible */}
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
                {REQUEST_SORTS.find((s) => s.value === filters.sort)?.label}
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
                    title={filters.search ? `لا نتائج لـ «${filters.search}»` : 'لا توجد طلبات مطابقة'}
                    description="لم يطابق أي طلب عوامل التصفية الحالية. جرّب توسيع نطاق البحث أو مسح المرشّحات."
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
                    icon={<Briefcase className="size-7" />}
                    title="لا توجد طلبات قانونية بعد"
                    description="سجّل أول طلب لشركة، أسنده لمستشار، وحدّد موعد إنجازه ليتابعه النظام حتى الاعتماد."
                  />
                  {canCreate && (
                    <div className="flex justify-center pb-10">
                      <Link href="/advisory/requests/create" className={BTN.gold}>
                        <Plus className="size-4" />
                        تسجيل طلب جديد
                      </Link>
                    </div>
                  )}
                </div>
              )
            ) : (
              <>
                {/* `relative` is load-bearing: it is what stops the whole PAGE
                    from scrolling sideways. The actions column header carries a
                    `sr-only` span, and `sr-only` is `position: absolute`. With
                    no positioned ancestor its containing block is the initial
                    one, so it escapes this scroller *and* the card's
                    `overflow-hidden`, sits at the far end of the scrolled-off
                    table (~160px past the viewport edge in RTL) and extends the
                    DOCUMENT's scroll area. Positioning this element makes it the
                    span's containing block, so the table's own scroller absorbs
                    it. Any absolutely-positioned child added inside a scrolling
                    table needs the same containment. */}
                <div
                  className={cn('relative overflow-x-auto transition-opacity', fetching && 'pointer-events-none opacity-55')}
                  aria-busy={fetching}
                >
                  <table className="w-full text-right">
                    <thead>
                      <tr className="border-b border-[#e3e8f0] bg-[#f7f9fc] text-[12px] text-[#8a94a6]">
                        <th scope="col" className="px-5 py-3 font-semibold">الطلب</th>
                        <th scope="col" className="px-3 py-3 font-semibold">العميل</th>
                        <th scope="col" className="px-3 py-3 font-semibold">النوع</th>
                        <th scope="col" className="px-3 py-3 font-semibold">الأولوية</th>
                        <th scope="col" className="px-3 py-3 font-semibold">الحالة</th>
                        <th scope="col" className="px-3 py-3 font-semibold">الاستحقاق</th>
                        <th scope="col" className="px-3 py-3 font-semibold">المُسند إليه</th>
                        <th scope="col" className="px-5 py-3 font-semibold">
                          <span className="sr-only">إجراءات</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {requests.data.map((row) => {
                        const due    = requestDueRisk(row.due_date, row.status)
                        const status = requestStatus(row.status)
                        const final  = isRequestFinal(row.status)
                        const can    = row.can
                        const owner  = row.assignee

                        // One transition verb inline; the rest behind ⋯, so a
                        // row never shows three competing actions.
                        const inline = can?.assign && !owner ? 'assign'
                          : can?.approve ? 'approve'
                          : can?.submit ? 'submit'
                          : null

                        const menu: MenuAction[] = [
                          ...(can?.assign && (owner || inline !== 'assign')
                            ? [{
                                key: 'assign',
                                label: owner ? 'إعادة إسناد الطلب' : 'إسناد الطلب',
                                icon: <UserPlus className="size-4" />,
                                onSelect: () => setAssignTarget(row),
                              }]
                            : []),
                          ...(can?.submit && inline !== 'submit'
                            ? [{
                                key: 'submit',
                                label: 'إرسال للمراجعة الداخلية',
                                icon: <Send className="size-4" />,
                                onSelect: () => void submitForReview(row),
                              }]
                            : []),
                          ...(can?.reject
                            ? [{
                                key: 'reject',
                                label: 'إرجاع للتنفيذ',
                                icon: <Undo2 className="size-4" />,
                                onSelect: () => setRejectTarget(row),
                              }]
                            : []),
                          ...(row.client
                            ? [{
                                key: 'client',
                                label: 'فتح ملف العميل',
                                icon: <Building2 className="size-4" />,
                                onSelect: () => router.visit(`/clients/${row.client!.id}`),
                              }]
                            : []),
                          ...(can?.update
                            ? [{
                                key: 'task',
                                label: 'مهمة جديدة على هذا الطلب',
                                icon: <ClipboardList className="size-4" />,
                                onSelect: () => router.visit(`/tasks/create?legal_request_id=${row.id}`),
                              }]
                            : []),
                          ...(can?.cancel
                            ? [{
                                key: 'cancel',
                                label: 'إلغاء الطلب',
                                icon: <Ban className="size-4" />,
                                danger: true,
                                onSelect: () => void cancel(row),
                              }]
                            : []),
                        ]

                        return (
                          <tr
                            key={row.id}
                            onClick={() => router.visit(`/advisory/requests/${row.id}`)}
                            className={cn(
                              'cursor-pointer border-b border-[#eef1f6] transition-colors last:border-0 hover:bg-[#f9fbfd]',
                              due.risk === 'overdue' && 'bg-[#fbe7e7]/25',
                            )}
                          >
                            {/* Identity — number is the handle staff quote aloud */}
                            <td className="px-5 py-3.5">
                              <div className="flex items-start gap-2.5">
                                <span
                                  aria-hidden="true"
                                  className={cn(
                                    'mt-1.5 size-2 shrink-0 rounded-full',
                                    !owner ? 'bg-[#d24a4a]'
                                      : due.risk === 'overdue' ? 'bg-[#d24a4a]'
                                      : due.risk === 'today' ? 'bg-[#c9a227]'
                                      : final || row.status === 'completed' ? 'bg-[#1f9d6b]'
                                      : 'bg-[#cfd6e2]',
                                  )}
                                />
                                <div className="min-w-0">
                                  <span className="flex items-center gap-1.5">
                                    <Link
                                      href={`/advisory/requests/${row.id}`}
                                      onClick={(e) => e.stopPropagation()}
                                      dir="ltr"
                                      className="rounded font-mono text-[12.5px] font-bold text-[#1e2f54] transition-colors hover:text-[#b8902a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9a227]/45"
                                    >
                                      {row.request_number}
                                    </Link>
                                    {row.source === 'portal' && (
                                      <span className="rounded bg-[#e6f0fb] px-1.5 text-[10.5px] font-bold text-[#2f76c4]">
                                        من البوابة
                                      </span>
                                    )}
                                  </span>
                                  <Link
                                    href={`/advisory/requests/${row.id}`}
                                    onClick={(e) => e.stopPropagation()}
                                    className="mt-0.5 block max-w-[300px] truncate rounded text-[14px] font-semibold text-[#1c2434] transition-colors hover:text-[#b8902a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9a227]/45"
                                  >
                                    {row.subject}
                                  </Link>
                                </div>
                              </div>
                            </td>

                            <td className="px-3 py-3.5">
                              <span className="block max-w-[190px] truncate text-[13px] font-medium text-[#1c2434]">
                                {row.client?.company_name || row.client?.name || '—'}
                              </span>
                              <span className="block max-w-[190px] truncate text-[11.5px] text-[#a8b0be]">
                                {row.contact?.name ?? '—'}
                              </span>
                            </td>

                            <td className="whitespace-nowrap px-3 py-3.5">
                              <span className={cn('inline-flex items-center rounded-full px-2.5 py-1 text-[12px] font-bold', type.tone(row.type))}>
                                {type.label(row.type)}
                              </span>
                            </td>

                            <td className="whitespace-nowrap px-3 py-3.5">
                              <span className={cn('inline-flex items-center rounded-full px-2.5 py-1 text-[12px] font-bold', priority.tone(row.priority))}>
                                {priority.label(row.priority)}
                              </span>
                            </td>

                            <td className="whitespace-nowrap px-3 py-3.5">
                              <Badge tone={status.tone}>{status.label}</Badge>
                            </td>

                            {/* Calendar date — formatted without a timezone shift */}
                            <td className="whitespace-nowrap px-3 py-3.5">
                              {row.due_date ? (
                                <>
                                  <span dir="ltr" className={cn('block text-right text-[13.5px] tabular-nums', DUE_TEXT_TONE[due.risk])}>
                                    {fmtCalendar(row.due_date, { year: 'numeric', month: 'short', day: 'numeric' })}
                                  </span>
                                  {due.text && (
                                    <span className={cn('mt-0.5 inline-block rounded px-1.5 text-[11px] font-bold', due.tone)}>
                                      {due.text}
                                    </span>
                                  )}
                                </>
                              ) : (
                                <span className="text-[12.5px] text-[#a8b0be]">—</span>
                              )}
                            </td>

                            <td className="px-3 py-3.5">
                              {owner ? (
                                <span className="flex items-center gap-2">
                                  <Avatar name={owner.name} />
                                  <span className="block max-w-[140px] truncate text-[13px] font-medium text-[#1c2434]">
                                    {owner.name}
                                  </span>
                                </span>
                              ) : (
                                <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-bold', T.danger)}>
                                  <Inbox className="size-3.5" />
                                  غير مُسنَد
                                </span>
                              )}
                            </td>

                            <td className="px-5 py-3.5">
                              <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                                {inline === 'assign' && (
                                  <button
                                    type="button"
                                    onClick={() => setAssignTarget(row)}
                                    aria-label={`إسناد الطلب ${row.request_number}`}
                                    title="إسناد الطلب"
                                    className="grid size-8 place-items-center rounded-lg border border-transparent text-[#d24a4a] transition-colors hover:border-[#d24a4a]/25 hover:bg-[#fbe7e7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d24a4a]/40"
                                  >
                                    <UserPlus className="size-4" />
                                  </button>
                                )}
                                {inline === 'approve' && (
                                  <button
                                    type="button"
                                    onClick={() => void approve(row)}
                                    aria-label={`اعتماد الطلب ${row.request_number}`}
                                    title="اعتماد وإنجاز"
                                    className="grid size-8 place-items-center rounded-lg border border-transparent text-[#1f9d6b] transition-colors hover:border-[#1f9d6b]/25 hover:bg-[#e4f6ee] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1f9d6b]/40"
                                  >
                                    <Check className="size-4" />
                                  </button>
                                )}
                                {inline === 'submit' && (
                                  <button
                                    type="button"
                                    onClick={() => void submitForReview(row)}
                                    aria-label={`إرسال الطلب ${row.request_number} للمراجعة الداخلية`}
                                    title="إرسال للمراجعة الداخلية"
                                    className="grid size-8 place-items-center rounded-lg border border-transparent text-[#b8902a] transition-colors hover:border-[#c9a227]/35 hover:bg-[#f6edd2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9a227]/40"
                                  >
                                    <Send className="size-4" />
                                  </button>
                                )}
                                {can?.update && (
                                  <Link
                                    href={`/advisory/requests/${row.id}/edit`}
                                    aria-label={`تعديل الطلب ${row.request_number}`}
                                    title="تعديل"
                                    className="grid size-8 place-items-center rounded-lg border border-transparent text-[#5b6677] transition-colors hover:border-[#e3e8f0] hover:bg-[#f7f9fc] hover:text-[#1e2f54] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1e2f54]/30"
                                  >
                                    <Pencil className="size-4" />
                                  </Link>
                                )}
                                <ActionMenu actions={menu} label={`إجراءات أخرى على الطلب ${row.request_number}`} />
                              </div>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>

                <Pager
                  page={requests}
                  unitLabel="طلب"
                  perPageOptions={perPageOptions}
                  onPerPage={(n) => apply({ per_page: n })}
                />
              </>
            )}
          </motion.div>
        </motion.div>
      </PageShell>

      <AssignRequestDialog target={assignTarget} advisers={users} onClose={() => setAssignTarget(null)} />
      <RejectRequestDialog target={rejectTarget} onClose={() => setRejectTarget(null)} />
      {confirmDialog}
    </AppLayout>
  )
}

/* ── Local primitives ──────────────────────────────────────────────────── */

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

function Avatar({ name }: { name?: string | null }) {
  return (
    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-[#16233f]/[0.07] text-[11px] font-bold text-[#1e2f54] ring-1 ring-inset ring-[#16233f]/10">
      {name?.trim().charAt(0) || '؟'}
    </span>
  )
}
