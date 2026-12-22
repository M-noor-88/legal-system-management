import { Head, Link, router } from '@inertiajs/react'
import {
  Briefcase, CalendarPlus, Ellipsis, FolderOpen, ListChecks, Pencil, Plus, Scale, Search, User as UserIcon, UserPlus, X,
} from 'lucide-react'
import AppLayout from '@/Layouts/AppLayout'
import { LensTabs, type LensTab } from '@/Components/list/LensTabs'
import { FilterSelect, ListToolbar, SearchInput } from '@/Components/list/ListToolbar'
import { QuickChips, type QuickChip } from '@/Components/list/QuickChips'
import { AppliedBar, type AppliedChip } from '@/Components/list/AppliedBar'
import { ListEmpty, PageHead } from '@/Components/list/PageHead'
import { useListQuery } from '@/Components/list/useListQuery'
import {
  LIST_TABLE, LIST_TBODY, LIST_TD, LIST_TD_DANGER, LIST_TD_MAIN, LIST_TH, LIST_THEAD, LIST_TR, LIST_TR_DANGER,
} from '@/Components/list/tableStyles'
import { PartiesLine } from '@/Components/record/PartiesLine'
import { Code, Initial, Pill } from '@/Components/dashboard/kit'
import { Dropdown, MENU_ITEM_CLASS } from '@/Components/shell/Dropdown'
import { Pager } from '@/Components/ui/DataTable'
import { btn, ICON_ACTION } from '@/Components/ui/buttonStyles'
import { usePermissions } from '@/lib/permissions'
import { useLookup } from '@/lib/lookups'
import { caseOutcome, caseStatus, isCaseOpen } from '@/lib/statuses'
import { countNoun, formatCount, formatDay, formatWeekdayDay, relativeDays } from '@/lib/format'
import { ACTIVE_CASES, CASES_GEN, HEARINGS } from '@/lib/cases'
import { cn } from '@/lib/utils'
import type { PaginatedData } from '@/types/models'
import type { PageProps } from '@/types/inertia'
import type { CaseDocketSummary, CaseFilters, CaseLens, CaseQuick, CaseRow, CaseSort } from '@/types/cases'

interface Props extends PageProps {
  cases: PaginatedData<CaseRow>
  filters: CaseFilters
  statusCounts: { active: number; closed: number; suspended: number; all: number }
  quickCounts: Partial<Record<CaseQuick, number>>
  summary: CaseDocketSummary
  access: { own: boolean; hearings: boolean; advisory: boolean }
  sorts: CaseSort[]
  lawyers: { id: string; name: string }[]
  courts: { id: number; name: string }[]
  /** The name behind `?client_id=` — for its applied-filter chip. */
  clientName: string | null
  perPageOptions: number[]
}

const SORT_LABEL: Record<CaseSort, string> = {
  priority: 'الأولوية: المحاضر ثم أقرب جلسة',
  recent: 'الأحدث قيداً',
  number: 'رقم القضية',
}

/** The order, as the applied bar states it. */
const SORT_NOTE: Record<CaseSort, string> = {
  priority: 'ما ينتظر محضراً أولاً، ثم أقرب جلسة',
  recent: 'الأحدث قيداً أولاً',
  number: 'برقم القضية',
}

const QUICK: Record<CaseQuick, { label: string; dot: string }> = {
  minutes:  { label: 'جلسة بلا محضر',          dot: 'bg-danger' },
  week:     { label: 'جلسة خلال 7 أيام',       dot: 'bg-gold-500' },
  nosched:  { label: 'نشطة بلا جلسة مجدولة',   dot: 'bg-warning' },
  advisory: { label: 'نشأت من طلب قانوني',     dot: 'bg-gold-600' },
}

const LENS_LABEL: Record<CaseLens, string> = { active: 'النشطة', closed: 'المغلقة', all: 'الكل', suspended: 'معلّقة' }

export default function CasesIndex({
  cases, filters, statusCounts, quickCounts, summary, access, sorts, lawyers, courts, clientName, perPageOptions,
}: Props) {
  const { can } = usePermissions()
  const types = useLookup('case_type')
  const { apply, clear, fetching } = useListQuery('/cases', filters, {
    only: ['cases', 'filters', 'statusCounts', 'quickCounts'],
    defaults: { status: 'active', sort: sorts[0], per_page: 25 },
  })

  const officeEmpty = summary.total === 0
  const mine = filters.mine === '1'

  // «معلّقة» exists in the enum but nothing writes it yet (LIT-02): the tab
  // appears only while a row could actually be found under it.
  const lenses: LensTab<CaseLens>[] = [
    { key: 'active', label: LENS_LABEL.active, count: statusCounts.active },
    { key: 'closed', label: LENS_LABEL.closed, count: statusCounts.closed },
    { key: 'all', label: LENS_LABEL.all, count: statusCounts.all },
    ...(statusCounts.suspended > 0 || filters.status === 'suspended'
      ? [{ key: 'suspended' as const, label: LENS_LABEL.suspended, count: statusCounts.suspended }]
      : []),
  ]

  const chips: QuickChip<CaseQuick>[] = (Object.keys(QUICK) as CaseQuick[])
    .filter((k) => quickCounts[k] !== undefined)
    .map((k) => ({ key: k, label: QUICK[k].label, dot: QUICK[k].dot, count: quickCounts[k] ?? 0 }))

  const lawyerName = (id: string) => lawyers.find((l) => l.id === id)?.name ?? '—'
  const courtName = (id: number) => courts.find((c) => c.id === id)?.name ?? '—'

  const applied: AppliedChip[] = [
    filters.search ? { key: 'search', label: `بحث: «${filters.search}»`, onRemove: () => apply({ search: null }) } : null,
    filters.client_id ? { key: 'client', label: `العميل: ${clientName ?? '—'}`, onRemove: () => apply({ client_id: null }) } : null,
    mine ? { key: 'mine', label: 'قضاياي', onRemove: () => apply({ mine: null }) } : null,
    filters.type ? { key: 'type', label: types.label(filters.type), onRemove: () => apply({ type: null }) } : null,
    filters.lawyer_id ? { key: 'lawyer', label: `المحامي: ${lawyerName(filters.lawyer_id)}`, onRemove: () => apply({ lawyer_id: null }) } : null,
    filters.court_id ? { key: 'court', label: courtName(filters.court_id), onRemove: () => apply({ court_id: null }) } : null,
    filters.quick ? { key: 'quick', label: QUICK[filters.quick].label, onRemove: () => apply({ quick: null }) } : null,
  ].filter((c): c is AppliedChip => c !== null)

  const clearAll = () => clear({ per_page: filters.per_page, sort: filters.sort, status: filters.status })

  const newCase = can('cases.create') && (
    <Link href="/cases/create" className={btn('primary')}>
      <Plus aria-hidden="true" />قضية جديدة
    </Link>
  )

  return (
    <AppLayout>
      <Head title="القضايا" />

      <div className="px-4 pb-12 pt-4 sm:px-6 sm:pb-14 sm:pt-[22px]">
        <PageHead
          icon={<Scale />}
          title="القضايا"
          sub={officeEmpty
            ? 'لم تُفتح قضايا بعد. ابدأ بعميل، ثم افتح قضيته من هنا أو من ملفه.'
            : <Sentence summary={summary} />}
          actions={newCase}
        />

        <section aria-label="سجل القضايا" className="flex min-w-0 flex-col rounded-xl border border-line bg-white shadow-card">
          <LensTabs
            label="حالة القضية"
            active={filters.status}
            onSelect={(k) => apply({ status: k })}
            hideCounts={officeEmpty}
            tabs={lenses}
            end={!access.own && !officeEmpty && (
              <button
                type="button"
                aria-pressed={mine}
                onClick={() => apply({ mine: mine ? null : '1', lawyer_id: null })}
                className={cn(
                  'inline-flex h-[30px] items-center gap-1.5 rounded-lg border px-2.5 text-[12.5px] font-bold transition-colors',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-500/70',
                  mine ? 'border-navy-800 bg-navy-800 text-white' : 'border-line bg-white text-navy-800 hover:border-line-strong',
                )}
              >
                <UserIcon className="size-3.5" aria-hidden="true" />قضاياي
              </button>
            )}
          />

          {officeEmpty ? (
            <ListEmpty
              icon={<Scale />}
              title="لا قضايا بعد"
              actions={(
                <>
                  {can('cases.create') && (
                    <Link href="/cases/create" className={btn('primary', 'sm')}><Plus aria-hidden="true" />فتح أول قضية</Link>
                  )}
                  {can('clients.create') && (
                    <Link href="/clients/create" className={btn('ghost', 'sm')}><UserPlus aria-hidden="true" />تسجيل عميل</Link>
                  )}
                </>
              )}
            >
              كل قضية تبدأ بعميل مسجّل. افتح القضية لتُجدوَل جلساتها وتُتابَع مهامها ومستنداتها من ملف واحد.
            </ListEmpty>
          ) : (
            <>
              <ListToolbar>
                <SearchInput
                  value={filters.search}
                  onSearch={(term) => apply({ search: term })}
                  label="البحث في القضايا"
                  placeholder="رقم القضية، رقم ناجز، الموضوع، اسم العميل أو أحد الأطراف…"
                />
                <FilterSelect label="نوع القضية" value={filters.type ?? ''} onChange={(v) => apply({ type: v })}>
                  <option value="">كل الأنواع</option>
                  {types.options.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                </FilterSelect>
                {!access.own && (
                  <FilterSelect label="المحامي المسؤول" value={filters.lawyer_id ?? ''} onChange={(v) => apply({ lawyer_id: v, mine: null })}>
                    <option value="">كل المحامين</option>
                    {lawyers.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                  </FilterSelect>
                )}
                <FilterSelect label="المحكمة" value={filters.court_id ?? ''} onChange={(v) => apply({ court_id: v })}>
                  <option value="">كل المحاكم</option>
                  {courts.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </FilterSelect>
                <FilterSelect label="ترتيب" value={filters.sort} onChange={(v) => apply({ sort: v })}>
                  {sorts.map((s) => <option key={s} value={s}>{SORT_LABEL[s]}</option>)}
                </FilterSelect>
              </ListToolbar>

              <QuickChips label="يحتاج نظرة:" chips={chips} active={filters.quick} onToggle={(k) => apply({ quick: k })} />

              <AppliedBar
                chips={applied}
                onClearAll={clearAll}
                range={{ from: cases.from, to: cases.to, total: cases.total }}
                unit={CASES_GEN}
                note={<>مرتّبة: <b className="text-ink-2">{SORT_NOTE[filters.sort]}</b></>}
              />

              <div aria-busy={fetching} className={cn('transition-opacity duration-150', fetching && 'opacity-50')}>
                {cases.data.length === 0 ? (
                  <ListEmpty
                    icon={<Search />}
                    title="لا قضايا مطابقة"
                    actions={(
                      <button type="button" onClick={clearAll} className={btn('ghost', 'sm')}>
                        <X aria-hidden="true" />مسح كل عوامل التصفية
                      </button>
                    )}
                  >
                    البحث يشمل رقم القضية ورقم ناجز والموضوع واسم العميل وأسماء الأطراف. جرّب توسيعه أو مسح الشرائح.
                  </ListEmpty>
                ) : (
                  <div className="overflow-x-auto max-[760px]:overflow-visible">
                    <table className={LIST_TABLE}>
                      <thead className={LIST_THEAD}>
                        <tr>
                          <th scope="col" className={LIST_TH}>القضية · الأطراف · المحكمة</th>
                          {!access.own && <th scope="col" className={LIST_TH}>المحامي المسؤول</th>}
                          {access.hearings ? (
                            <>
                              <th scope="col" className={LIST_TH}>الجلسة القادمة</th>
                              <th scope="col" className={LIST_TH}>آخر ما جرى</th>
                            </>
                          ) : (
                            <th scope="col" className={LIST_TH}>الحالة</th>
                          )}
                          <th scope="col" className={LIST_TH}><span className="sr-only">إجراءات</span></th>
                        </tr>
                      </thead>
                      <tbody className={LIST_TBODY}>
                        {cases.data.map((c) => (
                          <CaseRowView
                            key={c.id}
                            row={c}
                            access={access}
                            canHearing={can('hearings.create')}
                            canTask={can('tasks.create')}
                          />
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {cases.data.length > 0 && (
                <Pager
                  page={cases}
                  unitLabel="قضية"
                  showRange={false}
                  perPageOptions={perPageOptions}
                  onPerPage={(n) => apply({ per_page: n })}
                />
              )}
            </>
          )}
        </section>
      </div>
    </AppLayout>
  )
}

/**
 * «8 قضايا نشطة من أصل 12 · أقرب جلسة غداً الساعة 09:30 في C-0007 · جلسة واحدة
 * انقضت دون محضر» — and, at scope `own`, the same sentence about the viewer's
 * own docket.
 */
function Sentence({ summary }: { summary: CaseDocketSummary }) {
  const next = summary.next
  const missed = summary.missed ?? 0

  return (
    <>
      <b>{countNoun(summary.active, ACTIVE_CASES)}</b>
      {summary.own ? ' مُسندة إليك' : <> من أصل <span dir="ltr">{formatCount(summary.total)}</span></>}
      {next && (
        <>
          {' · أقرب جلسة '}
          <b>
            {next.days === 0 ? 'اليوم الساعة ' : next.days === 1 ? 'غداً الساعة ' : `${formatWeekdayDay(next.date)} `}
            <span dir="ltr">{next.time}</span>
          </b>
          {' في '}
          <Link href={`/cases/${next.caseId}`} className="rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-500/70">
            <Code>{next.number}</Code>
          </Link>
        </>
      )}
      {missed > 0 && (
        <>
          {' · '}
          <b className="!text-danger">{countNoun(missed, HEARINGS)}</b>
          {summary.own ? ' بانتظار محضرك' : missed === 2 ? ' انقضتا دون محضر' : ' انقضت دون محضر'}
        </>
      )}
    </>
  )
}

function CaseRowView({ row: c, access, canHearing, canTask }: {
  row: CaseRow
  access: Props['access']
  canHearing: boolean
  canTask: boolean
}) {
  const types = useLookup('case_type')
  const open = isCaseOpen(c.status)
  const missed = open ? c.hearings?.missed ?? null : null
  const href = `/cases/${c.id}`
  const td = cn(LIST_TD, missed && LIST_TD_DANGER)
  const place = [c.court, c.division].filter(Boolean).join(' — ')

  return (
    <tr onClick={() => router.visit(href)} className={cn(LIST_TR, missed && LIST_TR_DANGER)}>
      <td data-l="القضية والأطراف" className={cn(td, LIST_TD_MAIN, 'min-w-[380px]')}>
        <div className="flex min-w-0 items-start gap-2.5 max-[760px]:mt-0.5">
          <Link
            href={href}
            onClick={(e) => e.stopPropagation()}
            dir="ltr"
            className="mt-0.5 inline-block shrink-0 whitespace-nowrap rounded-[5px] border border-line bg-navy-25 px-1.5 font-mono text-[11.5px] font-semibold leading-[18px] text-navy-800 hover:border-gold-500 hover:bg-gold-50 hover:text-gold-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-500/70"
          >
            {c.number}
          </Link>
          <div className="min-w-0">
            <Link
              href={href}
              onClick={(e) => e.stopPropagation()}
              className="block truncate rounded font-bold text-ink hover:text-navy-700 hover:underline hover:underline-offset-[3px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-500/70"
            >
              {c.subject}
            </Link>
            {c.client && <PartiesLine className="mt-0.5" ours={c.client.name} clientRole={c.client_role} parties={c.parties} />}
            <div className="mt-[3px] flex min-w-0 items-center gap-1.5">
              <span className="shrink-0 whitespace-nowrap rounded-[5px] bg-line-2 px-1.5 text-[11px] font-bold leading-[18px] text-ink-2">{types.label(c.type)}</span>
              {place && <span className="min-w-0 truncate text-[12px] text-subtle">{place}</span>}
              {c.origin && (
                <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-gold-100 bg-gold-50 px-[7px] text-[11px] font-bold leading-[18px] text-gold-700">
                  <Briefcase className="size-3" aria-hidden="true" />نشأت من طلب قانوني
                </span>
              )}
            </div>
          </div>
        </div>
      </td>

      {!access.own && (
        <td data-l="المحامي المسؤول" className={td}>
          {c.lawyer
            ? <span className="inline-flex items-center gap-[7px] whitespace-nowrap"><Initial name={c.lawyer.name} />{c.lawyer.name}</span>
            : <span className="text-subtle">—</span>}
        </td>
      )}

      {access.hearings ? (
        <>
          <td data-l={open ? 'الجلسة القادمة' : 'الإغلاق'} className={td}>
            {open ? <NextCell row={c} /> : <ClosedCell row={c} />}
          </td>
          <td data-l={open ? 'آخر ما جرى' : 'ملاحظة الإغلاق'} className={td}>
            {open ? <LastCell row={c} /> : (
              <div className="flex min-w-0 flex-col leading-[1.4]">
                <span className="whitespace-nowrap text-[11.5px] text-subtle">ملاحظة الإغلاق</span>
                <span className="line-clamp-2 max-w-[230px] text-[12.5px] leading-[1.55] text-ink-2">{c.closingNote ?? '—'}</span>
              </div>
            )}
          </td>
        </>
      ) : (
        <td data-l="الحالة" className={td}>
          {open ? <Pill tone={caseStatus(c.status).tone}>{caseStatus(c.status).label}</Pill> : <ClosedCell row={c} />}
        </td>
      )}

      <td className={cn(td, 'max-[760px]:pt-2')} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-end gap-1 max-[760px]:justify-start">
          {missed?.can.addMinutes ? (
            <Link href={`/hearings/${missed.id}/minutes`} className={btn('ghost', 'sm')}>تسجيل المحضر</Link>
          ) : (
            <Dropdown
              label={`إجراءات القضية ${c.number}`}
              trigger={<Ellipsis className="size-4" aria-hidden="true" />}
              triggerClassName={ICON_ACTION}
              panelClassName="min-w-[220px] p-1.5"
            >
              {() => (
                <>
                  <Link role="menuitem" href={href} className={MENU_ITEM_CLASS}>
                    <FolderOpen className="size-4 text-subtle" aria-hidden="true" />فتح الملف
                  </Link>
                  {open && canHearing && (
                    <Link role="menuitem" href={`/hearings/create?case_id=${c.id}`} className={MENU_ITEM_CLASS}>
                      <CalendarPlus className="size-4 text-subtle" aria-hidden="true" />جدولة جلسة
                    </Link>
                  )}
                  {open && canTask && (
                    <Link role="menuitem" href={`/tasks/create?case_id=${c.id}`} className={MENU_ITEM_CLASS}>
                      <ListChecks className="size-4 text-subtle" aria-hidden="true" />مهمة على القضية
                    </Link>
                  )}
                  {c.can.update && (
                    <>
                      <div role="separator" className="mx-1 my-1.5 h-px bg-line-2" />
                      <Link role="menuitem" href={`/cases/${c.id}/edit`} className={MENU_ITEM_CLASS}>
                        <Pencil className="size-4 text-subtle" aria-hidden="true" />تعديل
                      </Link>
                    </>
                  )}
                </>
              )}
            </Dropdown>
          )}
        </div>
      </td>
    </tr>
  )
}

/** The next sitting as a clerk says it — or the one still waiting for its minutes, which outranks it. */
function NextCell({ row: c }: { row: CaseRow }) {
  const hearingTypes = useLookup('hearing_type')
  const missed = c.hearings?.missed
  const next = c.hearings?.next

  if (missed) {
    return (
      <div className="flex flex-col items-start gap-[5px]">
        <Pill tone="danger">بانتظار محضر</Pill>
        <span className="whitespace-nowrap text-[12px] text-subtle">
          جلسة {formatWeekdayDay(missed.date)} · <span dir="ltr">{missed.time}</span>
          {missed.count > 1 && ` · و${countNoun(missed.count - 1, { one: 'جلسة أخرى', two: 'جلستان أخريان', few: 'جلسات أخرى', many: 'جلسة أخرى' })}`}
        </span>
        {next && <span className="whitespace-nowrap text-[11.5px] text-subtle">التالية {formatWeekdayDay(next.date)}</span>}
      </div>
    )
  }

  if (!next) return <span className="text-[12.5px] text-subtle">لم تُجدول بعد</span>

  const soon = next.days <= 1
  return (
    <div className="flex flex-col whitespace-nowrap leading-[1.35]">
      <span className={cn('font-bold', soon ? 'text-gold-700' : 'text-ink')}>
        {soon ? relativeDays(next.days) : formatWeekdayDay(next.date)} · <span dir="ltr">{next.time}</span>
      </span>
      <span className={cn('text-[11.5px] font-bold', next.days <= 7 ? 'text-gold-700' : 'text-subtle')}>
        {soon ? formatWeekdayDay(next.date) : relativeDays(next.days)} · {hearingTypes.label(next.type)}
      </span>
    </div>
  )
}

/** «آخر ما جرى»: the last held sitting, its result and what it decided. */
function LastCell({ row: c }: { row: CaseRow }) {
  const results = useLookup('hearing_result')
  const last = c.hearings?.last

  return (
    <div className="flex min-w-0 flex-col leading-[1.4]">
      {last ? (
        <>
          <span className="whitespace-nowrap text-[11.5px] text-subtle">
            {formatWeekdayDay(last.date)}{last.result && ` · ${results.label(last.result)}`}
          </span>
          {(last.decision ?? last.nextAction) && (
            <span className="line-clamp-2 max-w-[230px] text-[12.5px] leading-[1.55] text-ink-2">{last.decision ?? last.nextAction}</span>
          )}
        </>
      ) : (
        <>
          <span className="whitespace-nowrap text-[11.5px] text-subtle">لم تُعقد جلسات بعد</span>
          {c.filed && <span className="text-[12.5px] text-ink-2">قُيّدت في {formatDay(c.filed)}</span>}
        </>
      )}
    </div>
  )
}

/** A closed case: «مغلقة», its outcome, and when. */
function ClosedCell({ row: c }: { row: CaseRow }) {
  const status = caseStatus(c.status)
  const outcome = caseOutcome(c.outcome)

  return (
    <div className="flex flex-col items-start gap-[5px]">
      <span className="inline-flex items-center gap-1.5">
        <Pill tone={status.tone}>{status.label}</Pill>
        {outcome && <Pill tone={outcome.tone} dot={false}>{outcome.label}</Pill>}
      </span>
      {c.closed && <span className="whitespace-nowrap text-[12px] text-subtle">أُغلقت {formatDay(c.closed)}</span>}
    </div>
  )
}
