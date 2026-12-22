import { Head, Link, router, usePage } from '@inertiajs/react'
import { motion } from 'framer-motion'
import {
  CheckSquare, Plus, Search, X, SlidersHorizontal, ListChecks, AlarmClock,
  CalendarClock, Flame, Check, Play, Pencil, Trash2, Scale, SearchX, ClipboardList,
  ArrowUpDown, ArrowUp, ArrowDown, BellRing, BellOff, User as UserIcon, Briefcase,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import AppLayout from '@/Layouts/AppLayout'
import { Breadcrumb } from '@/Components/shared/Breadcrumb'
import {
  PageShell, PageHead, Badge, Empty, CARD, CARD_SOFT, BTN, T, STACK, RISE, FADE, fmtDateTime,
} from '@/Components/shared/DetailKit'
import { ActionMenu, type MenuAction } from '@/Components/ui/ActionMenu'
import { useConfirm } from '@/Components/ui/ConfirmDialog'
import { Pager } from '@/Components/ui/DataTable'
import { useLookup } from '@/lib/lookups'
import { taskStatus, dueRisk, DUE_TEXT_TONE, isTaskClosed } from '@/lib/tasks'
import { reminderLabel } from '@/lib/reminders'
import { fmtCalendar } from '@/lib/dates'
import { reportError } from '@/lib/reportError'
import { cn } from '@/lib/utils'
import type { Task, PaginatedData, User } from '@/types/models'
import type { PageProps } from '@/types/inertia'

type Option = { value: string; name: string }

interface Filters {
  search:      string | null
  status:      string | null
  priority:    string | null
  assigned_to: string | null
  due:         string | null
  /** '1' restricts to un-completed tasks. Set by the high-priority stat. */
  open:        string | null
  sort:        string
  dir:         'asc' | 'desc'
  per_page:    number
}

interface Props extends PageProps {
  tasks:          PaginatedData<Task>
  filters:        Filters
  /** Empty when the viewer's `tasks.view` scope is `own` — every row is already theirs. */
  users:          Pick<User, 'id' | 'name'>[]
  statuses:       Option[]
  statusCounts:   Record<string, number>
  stats:          { total: number; overdue: number; dueToday: number; highOpen: number }
  perPageOptions: number[]
  canCreate:      boolean
}

const SEARCH_DEBOUNCE_MS = 300

const SORTS: { value: string; label: string }[] = [
  { value: 'due_date',   label: 'تاريخ الاستحقاق' },
  { value: 'priority',   label: 'الأولوية' },
  { value: 'status',     label: 'الحالة' },
  { value: 'created_at', label: 'تاريخ الإنشاء' },
  { value: 'title',      label: 'عنوان المهمة' },
]

const DUE_WINDOWS: { value: string; label: string }[] = [
  { value: 'overdue', label: 'متأخرة عن موعدها' },
  { value: 'today',   label: 'تستحق اليوم' },
  { value: 'week',    label: 'خلال 7 أيام' },
]

const CONTROL =
  'h-10 rounded-lg border border-[#e3e8f0] bg-white px-3 text-sm text-[#1c2434] transition-colors ' +
  'focus:border-[#27406f] focus:outline-none focus:ring-2 focus:ring-[#1e2f54]/15'

export default function TasksIndex({
  tasks, filters, users, statuses, statusCounts, stats, perPageOptions, canCreate,
}: Props) {
  const priority = useLookup('task_priority')
  const { confirm, confirmDialog } = useConfirm()
  const authUserId = usePage<PageProps>().props.auth.user?.id ?? null

  const [search, setSearch] = useState(filters.search ?? '')
  const [fetching, setFetching] = useState(false)

  /** Push filter state to the server, dropping empties so the URL stays readable. */
  function apply(next: Partial<Record<keyof Filters, string | number | null>>) {
    // `page` is deliberately dropped: any filter change invalidates the offset,
    // and landing on page 7 of a 2-page result set reads as an empty list.
    const merged = { ...filters, ...next } as Record<string, string | number | null>
    const params: Record<string, string | number> = {}
    for (const [key, value] of Object.entries(merged)) {
      if (value !== null && value !== '') params[key] = value
    }

    router.get(
      '/tasks',
      params,
      {
        preserveState: true,
        preserveScroll: true,
        replace: true,
        only: ['tasks', 'filters', 'statusCounts', 'stats'],
      },
    )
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
  // because a clear-all navigation resolves asynchronously — comparing against
  // stale props would let a queued timer re-apply what the user just cleared.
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
    router.get('/tasks', {}, { preserveState: true, preserveScroll: true, replace: true })
  }

  function startTask(task: Task) {
    // No confirm: starting work is reversible by editing and costs nothing.
    router.post(`/tasks/${task.id}/start`, {}, { preserveScroll: true, onError: reportError })
  }

  async function completeTask(task: Task) {
    const ok = await confirm({
      title: `تأكيد إنجاز «${task.title}»؟`,
      message: 'ستُنقل المهمة إلى حالة «مكتملة» ويتوقف تذكيرها. يمكن لأصحاب الصلاحية تعديلها لاحقاً.',
      confirmLabel: 'إنجاز المهمة',
      tone: 'gold',
    })
    if (ok) router.post(`/tasks/${task.id}/complete`, {}, { preserveScroll: true, onError: reportError })
  }

  async function deleteTask(task: Task) {
    const ok = await confirm({
      title: `حذف المهمة «${task.title}»؟`,
      message: 'يُحذف سجل المهمة نهائياً ولا يمكن التراجع. لن تتأثر القضية المرتبطة بها.',
      confirmLabel: 'حذف المهمة',
      tone: 'danger',
    })
    if (ok) router.delete(`/tasks/${task.id}`, { preserveScroll: true, onError: reportError })
  }

  const mine = Boolean(authUserId && filters.assigned_to === authUserId)

  const activeChips = [
    filters.search   ? { key: 'search',   label: `بحث: «${filters.search}»`, clear: () => { resetSearchInput(); apply({ search: null }) } } : null,
    filters.status   ? { key: 'status',   label: `الحالة: ${taskStatus(filters.status).label}`, clear: () => apply({ status: null }) } : null,
    filters.priority ? { key: 'priority', label: `الأولوية: ${priority.label(filters.priority)}`, clear: () => apply({ priority: null }) } : null,
    filters.due      ? { key: 'due',      label: DUE_WINDOWS.find((d) => d.value === filters.due)?.label ?? '', clear: () => apply({ due: null }) } : null,
    filters.open     ? { key: 'open',     label: 'غير المكتملة فقط', clear: () => apply({ open: null }) } : null,
    filters.assigned_to
      ? {
          key: 'assigned_to',
          label: mine ? 'مهامي أنا' : `المسؤول: ${users.find((u) => u.id === filters.assigned_to)?.name ?? '—'}`,
          clear: () => apply({ assigned_to: null }),
        }
      : null,
  ].filter(Boolean) as { key: string; label: string; clear: () => void }[]

  const hasFilters = activeChips.length > 0
  const isEmpty = tasks.data.length === 0

  const tabs = [
    { value: '', label: 'الكل', count: statusCounts.all ?? 0 },
    ...statuses.map((s) => ({ value: s.value, label: s.name, count: statusCounts[s.value] ?? 0 })),
  ]

  return (
    <AppLayout>
      <Head title="المهام" />
      <PageShell>
        <Breadcrumb items={[{ label: 'الرئيسية', href: '/dashboard' }, { label: 'المهام' }]} />

        <PageHead
          icon={<CheckSquare className="size-6" />}
          title="المهام"
          subtitle="مهام الفريق الداخلية، مرتّبة حسب موعد الاستحقاق"
          actions={
            canCreate && (
              <Link href="/tasks/create" className={BTN.primary}>
                <Plus className="size-4" />
                مهمة جديدة
              </Link>
            )
          }
        />

        <motion.div variants={STACK} initial="initial" animate="animate" className="space-y-4">

          {/* ── Stat strip — workload totals, each one a filter ───────────── */}
          <motion.div variants={RISE} className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat
              icon={<ListChecks className="size-[18px]" />}
              label="إجمالي المهام"
              value={stats.total}
              tone={T.neutral}
              active={!hasFilters}
              onClick={clearAll}
            />
            <Stat
              icon={<AlarmClock className="size-[18px]" />}
              label="متأخرة عن موعدها"
              value={stats.overdue}
              tone={T.danger}
              active={filters.due === 'overdue'}
              onClick={() => apply({ due: filters.due === 'overdue' ? null : 'overdue', status: null })}
            />
            <Stat
              icon={<CalendarClock className="size-[18px]" />}
              label="تستحق اليوم"
              value={stats.dueToday}
              tone={T.gold}
              active={filters.due === 'today'}
              onClick={() => apply({ due: filters.due === 'today' ? null : 'today', status: null })}
            />
            <Stat
              icon={<Flame className="size-[18px]" />}
              label="أولوية عالية مفتوحة"
              value={stats.highOpen}
              tone={T.warning}
              active={filters.priority === 'high' && filters.open === '1'}
              onClick={() => {
                const on = filters.priority === 'high' && filters.open === '1'
                apply({ priority: on ? null : 'high', open: on ? null : '1', status: null })
              }}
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

              {authUserId && users.length > 0 && (
                <button
                  type="button"
                  aria-pressed={mine}
                  onClick={() => apply({ assigned_to: mine ? null : authUserId })}
                  className={cn(
                    'ms-auto inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[13px] font-bold transition-colors',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9a227]/40',
                    mine
                      ? 'border-[#c9a227]/50 bg-[#f6edd2] text-[#b8902a]'
                      : 'border-[#e3e8f0] bg-white text-[#5b6677] hover:border-[#cfd6e2] hover:text-[#1e2f54]',
                  )}
                >
                  <UserIcon className="size-3.5" />
                  مهامي
                </button>
              )}
            </div>

            {/* Row 2 — refinement */}
            <div className="flex flex-wrap items-center gap-3 p-3">
              <div className="relative min-w-[220px] flex-1">
                <Search className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-[#8a94a6]" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  aria-label="البحث في المهام"
                  placeholder="البحث بعنوان المهمة أو وصفها أو رقم القضية أو الطلب..."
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

              <div className="flex items-center gap-1.5 ms-auto">
                <select
                  value={filters.sort}
                  onChange={(e) => apply({ sort: e.target.value })}
                  aria-label="ترتيب حسب"
                  className={CONTROL}
                >
                  {SORTS.map((s) => (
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
                    title={filters.search ? `لا نتائج لـ «${filters.search}»` : 'لا توجد مهام مطابقة'}
                    description="لم تطابق أي مهمة عوامل التصفية الحالية. جرّب توسيع نطاق البحث أو مسح المرشّحات."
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
                    icon={<ClipboardList className="size-7" />}
                    title="لا توجد مهام بعد"
                    description="أنشئ أول مهمة، أسندها لأحد أعضاء الفريق، وحدّد موعد استحقاقها ليتابعها النظام."
                  />
                  {canCreate && (
                    <div className="flex justify-center pb-10">
                      <Link href="/tasks/create" className={BTN.gold}>
                        <Plus className="size-4" />
                        إنشاء مهمة جديدة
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
                        <th scope="col" className="px-5 py-3 font-semibold">المهمة</th>
                        <th scope="col" className="px-3 py-3 font-semibold">الأولوية</th>
                        <th scope="col" className="px-3 py-3 font-semibold">الحالة</th>
                        <th scope="col" className="px-3 py-3 font-semibold">الاستحقاق</th>
                        <th scope="col" className="px-3 py-3 font-semibold">التذكير</th>
                        <th scope="col" className="px-3 py-3 font-semibold">مسؤول التنفيذ</th>
                        <th scope="col" className="px-5 py-3 font-semibold">
                          <span className="sr-only">إجراءات</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {tasks.data.map((task) => {
                        const due    = dueRisk(task.due_date, task.status)
                        const status = taskStatus(task.status)
                        const closed = isTaskClosed(task.status)
                        const can    = task.can

                        // The inline slot carries whichever transition is next for
                        // this row's state; the other one moves into the menu, so
                        // a row never shows three verbs at once.
                        const startsInline = Boolean(can?.start)

                        const menu: MenuAction[] = [
                          ...(startsInline && can?.complete && !closed
                            ? [{
                                key: 'complete',
                                label: 'إنجاز المهمة',
                                icon: <Check className="size-4" />,
                                onSelect: () => void completeTask(task),
                              }]
                            : []),
                          ...(task.case
                            ? [{
                                key: 'case',
                                label: `فتح القضية ${task.case.case_number}`,
                                icon: <Scale className="size-4" />,
                                onSelect: () => router.visit(`/cases/${task.case!.id}`),
                              }]
                            : []),
                          ...(task.legal_request
                            ? [{
                                key: 'request',
                                label: `فتح الطلب ${task.legal_request.request_number}`,
                                icon: <Briefcase className="size-4" />,
                                onSelect: () => router.visit(`/advisory/requests/${task.legal_request!.id}`),
                              }]
                            : []),
                          ...(can?.update && closed
                            ? [{
                                key: 'edit',
                                label: 'تعديل المهمة',
                                icon: <Pencil className="size-4" />,
                                onSelect: () => router.visit(`/tasks/${task.id}/edit`),
                              }]
                            : []),
                          ...(can?.delete
                            ? [{
                                key: 'delete',
                                label: 'حذف المهمة',
                                icon: <Trash2 className="size-4" />,
                                danger: true,
                                onSelect: () => void deleteTask(task),
                              }]
                            : []),
                        ]

                        return (
                          <tr
                            key={task.id}
                            onClick={() => router.visit(`/tasks/${task.id}`)}
                            className={cn(
                              'cursor-pointer border-b border-[#eef1f6] transition-colors last:border-0 hover:bg-[#f9fbfd]',
                              due.risk === 'overdue' && 'bg-[#fbe7e7]/25',
                            )}
                          >
                            {/* Identity — title + the reference it belongs to; a task
                                has no number of its own, so the case number — or, since
                                D-14, the advisory request number — is its handle. */}
                            <td className="px-5 py-3.5">
                              <div className="flex items-start gap-2.5">
                                <span
                                  aria-hidden="true"
                                  className={cn(
                                    'mt-1.5 size-2 shrink-0 rounded-full',
                                    due.risk === 'overdue' ? 'bg-[#d24a4a]'
                                      : due.risk === 'today' ? 'bg-[#c9a227]'
                                      : closed ? 'bg-[#1f9d6b]' : 'bg-[#cfd6e2]',
                                  )}
                                />
                                <div className="min-w-0">
                                  <Link
                                    href={`/tasks/${task.id}`}
                                    onClick={(e) => e.stopPropagation()}
                                    className={cn(
                                      'block max-w-[320px] truncate rounded text-[14px] font-semibold transition-colors',
                                      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9a227]/45',
                                      closed ? 'text-[#5b6677] hover:text-[#b8902a]' : 'text-[#1c2434] hover:text-[#b8902a]',
                                    )}
                                  >
                                    {task.title}
                                  </Link>
                                  {task.case ? (
                                    <span className="mt-0.5 flex items-center gap-1.5 text-[12px] text-[#8a94a6]">
                                      <Scale className="size-3 shrink-0" />
                                      <span dir="ltr" className="font-mono">{task.case.case_number}</span>
                                      <span className="max-w-[180px] truncate">{task.case.subject}</span>
                                    </span>
                                  ) : task.legal_request ? (
                                    <span className="mt-0.5 flex items-center gap-1.5 text-[12px] text-[#8a94a6]">
                                      <Briefcase className="size-3 shrink-0" />
                                      <span dir="ltr" className="font-mono">{task.legal_request.request_number}</span>
                                      <span className="max-w-[180px] truncate">{task.legal_request.subject}</span>
                                    </span>
                                  ) : (
                                    <span className="mt-0.5 block text-[12px] italic text-[#a8b0be]">
                                      غير مرتبطة بمرجع
                                    </span>
                                  )}
                                </div>
                              </div>
                            </td>

                            <td className="whitespace-nowrap px-3 py-3.5">
                              <span className={cn('inline-flex items-center rounded-full px-2.5 py-1 text-[12px] font-bold', priority.tone(task.priority))}>
                                {priority.label(task.priority)}
                              </span>
                            </td>

                            <td className="whitespace-nowrap px-3 py-3.5">
                              <Badge tone={status.tone}>{status.label}</Badge>
                            </td>

                            {/* Calendar date — formatted without a timezone shift */}
                            <td className="whitespace-nowrap px-3 py-3.5">
                              <span dir="ltr" className={cn('block text-right text-[13.5px] tabular-nums', DUE_TEXT_TONE[due.risk])}>
                                {fmtCalendar(task.due_date, { year: 'numeric', month: 'short', day: 'numeric' })}
                              </span>
                              {due.text && (
                                <span className={cn('mt-0.5 inline-block rounded px-1.5 text-[11px] font-bold', due.tone)}>
                                  {due.text}
                                </span>
                              )}
                            </td>

                            <td className="whitespace-nowrap px-3 py-3.5">
                              {closed ? (
                                <span className="text-[12px] text-[#a8b0be]">—</span>
                              ) : task.reminder_sent_at ? (
                                <span
                                  className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#1f9d6b]"
                                  title={`أُرسل ${fmtDateTime(task.reminder_sent_at)}`}
                                >
                                  <BellRing className="size-3.5" />
                                  أُرسل
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1.5 text-[12px] text-[#8a94a6]">
                                  <BellOff className="size-3.5" />
                                  {reminderLabel(task.reminder_days)}
                                </span>
                              )}
                            </td>

                            <td className="px-3 py-3.5">
                              <span className="flex items-center gap-2">
                                <Avatar name={task.assignee?.name} />
                                <span className="min-w-0">
                                  <span className="block max-w-[150px] truncate text-[13px] font-medium text-[#1c2434]">
                                    {task.assignee?.name ?? '—'}
                                  </span>
                                  <span className="block max-w-[150px] truncate text-[11px] text-[#a8b0be]">
                                    أنشأها {task.creator?.name ?? '—'}
                                  </span>
                                </span>
                              </span>
                            </td>

                            {/* Inline = the action taken constantly; the rest behind ⋯ */}
                            <td className="px-5 py-3.5">
                              <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                                {startsInline ? (
                                  <button
                                    type="button"
                                    onClick={() => startTask(task)}
                                    aria-label={`بدء تنفيذ المهمة ${task.title}`}
                                    title="بدء التنفيذ"
                                    className="grid size-8 place-items-center rounded-lg border border-transparent text-[#7c5cd6] transition-colors hover:border-[#7c5cd6]/25 hover:bg-[#f1ebfb] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7c5cd6]/40"
                                  >
                                    <Play className="size-4" />
                                  </button>
                                ) : can?.complete && !closed ? (
                                  <button
                                    type="button"
                                    onClick={() => void completeTask(task)}
                                    aria-label={`إنجاز المهمة ${task.title}`}
                                    title="إنجاز المهمة"
                                    className="grid size-8 place-items-center rounded-lg border border-transparent text-[#1f9d6b] transition-colors hover:border-[#1f9d6b]/25 hover:bg-[#e4f6ee] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1f9d6b]/40"
                                  >
                                    <Check className="size-4" />
                                  </button>
                                ) : null}
                                {can?.update && !closed && (
                                  <Link
                                    href={`/tasks/${task.id}/edit`}
                                    aria-label={`تعديل المهمة ${task.title}`}
                                    title="تعديل"
                                    className="grid size-8 place-items-center rounded-lg border border-transparent text-[#5b6677] transition-colors hover:border-[#e3e8f0] hover:bg-[#f7f9fc] hover:text-[#1e2f54] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1e2f54]/30"
                                  >
                                    <Pencil className="size-4" />
                                  </Link>
                                )}
                                <ActionMenu actions={menu} label={`إجراءات أخرى على ${task.title}`} />
                              </div>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>

                <Pager
                  page={tasks}
                  unitLabel="مهمة"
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

/* ── Local primitives ──────────────────────────────────────────────────── */

/** Workload figure that doubles as its own filter. */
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
