import { Head, Link, router } from '@inertiajs/react'
import {
  Briefcase, Building2, Ellipsis, FolderOpen, Gavel, Globe, Pencil, Phone, Plus,
  Search, User as UserIcon, UserPlus, Users, X,
} from 'lucide-react'
import AppLayout from '@/Layouts/AppLayout'
import { LensTabs } from '@/Components/list/LensTabs'
import { FilterSelect, ListToolbar, SearchInput } from '@/Components/list/ListToolbar'
import { QuickChips, type QuickChip } from '@/Components/list/QuickChips'
import { AppliedBar, type AppliedChip } from '@/Components/list/AppliedBar'
import { ListEmpty, PageHead } from '@/Components/list/PageHead'
import { useListQuery } from '@/Components/list/useListQuery'
import {
  LIST_TABLE, LIST_TBODY, LIST_TD, LIST_TD_DANGER, LIST_TD_MAIN, LIST_TH, LIST_THEAD, LIST_TR, LIST_TR_DANGER,
} from '@/Components/list/tableStyles'
import { Pill } from '@/Components/dashboard/kit'
import { Dropdown, MENU_ITEM_CLASS } from '@/Components/shell/Dropdown'
import { Pager } from '@/Components/ui/DataTable'
import { btn, ICON_ACTION } from '@/Components/ui/buttonStyles'
import { usePermissions } from '@/lib/permissions'
import { clientStatus } from '@/lib/statuses'
import {
  countNoun, dueIn, formatAmount, formatDay, formatWeekdayDay, lateBy, relativeDays,
} from '@/lib/format'
import { cn } from '@/lib/utils'
import type { PaginatedData } from '@/types/models'
import type { PageProps } from '@/types/inertia'
import type { ClientDirectorySummary, ClientFilters, ClientRow } from '@/types/clients'

type Option = { value: string; name: string }
type QuickKey = 'active' | 'soon' | 'overdue' | 'portal' | 'suspended'

interface Props extends PageProps {
  clients: PaginatedData<ClientRow>
  filters: ClientFilters
  typeCounts: { all: number; company: number; individual: number }
  quickCounts: Partial<Record<QuickKey, number>>
  summary: ClientDirectorySummary
  access: { cases: boolean; hearings: boolean; finance: boolean }
  sorts: string[]
  cities: Option[]
  statuses: Option[]
  perPageOptions: number[]
}

const CLIENTS = { one: 'عميل واحد', two: 'عميلان', few: 'عملاء', many: 'عميلاً' }
const CLIENTS_GEN = { one: 'عميل واحد', two: 'عميلين', few: 'عملاء', many: 'عميلاً' }
const COMPANIES = { one: 'شركة واحدة', two: 'شركتان', few: 'شركات', many: 'شركة' }
const PEOPLE = { one: 'فرد واحد', two: 'فردان', few: 'أفراد', many: 'فرداً' }
const CLOSED_CASES = { one: 'قضية واحدة مغلقة', two: 'قضيتان مغلقتان', few: 'قضايا مغلقة', many: 'قضية مغلقة' }

const SORT_LABEL: Record<string, string> = {
  recent: 'الأحدث تسجيلاً',
  name: 'الاسم',
  next_hearing: 'أقرب جلسة',
  balance: 'الأعلى مستحقات',
}

const QUICK: Record<QuickKey, { label: string; dot: string }> = {
  active:    { label: 'لهم قضايا نشطة',  dot: 'bg-navy-700' },
  soon:      { label: 'جلسة خلال 7 أيام', dot: 'bg-gold-500' },
  overdue:   { label: 'مستحقات متأخرة',   dot: 'bg-danger' },
  portal:    { label: 'البوابة مفعّلة',    dot: 'bg-gold-600' },
  suspended: { label: 'موقوفون',          dot: 'bg-warning' },
}

export default function ClientsIndex({
  clients, filters, typeCounts, quickCounts, summary, access, sorts, cities, statuses, perPageOptions,
}: Props) {
  const { can } = usePermissions()
  const { apply, clear, fetching } = useListQuery('/clients', filters, {
    only: ['clients', 'filters', 'typeCounts', 'quickCounts'],
    defaults: { sort: 'recent', per_page: 25 },
  })

  const officeEmpty = summary.total === 0
  const cityName = (key: string) => cities.find((c) => c.value === key)?.name ?? key
  const statusName = (key: string) => statuses.find((s) => s.value === key)?.name ?? key
  const chips: QuickChip<QuickKey>[] = (Object.keys(QUICK) as QuickKey[])
    .filter((k) => quickCounts[k] !== undefined)
    .map((k) => ({ key: k, label: QUICK[k].label, dot: QUICK[k].dot, count: quickCounts[k] ?? 0 }))

  const applied: AppliedChip[] = [
    filters.type ? { key: 'type', label: filters.type === 'company' ? 'الشركات' : 'الأفراد', onRemove: () => apply({ type: null }) } : null,
    filters.search ? { key: 'search', label: `بحث: «${filters.search}»`, onRemove: () => apply({ search: null }) } : null,
    filters.city ? { key: 'city', label: cityName(filters.city), onRemove: () => apply({ city: null }) } : null,
    filters.status ? { key: 'status', label: statusName(filters.status), onRemove: () => apply({ status: null }) } : null,
    filters.quick ? { key: 'quick', label: QUICK[filters.quick as QuickKey]?.label ?? filters.quick, onRemove: () => apply({ quick: null }) } : null,
  ].filter((c): c is AppliedChip => c !== null)

  const clearAll = () => clear({ per_page: filters.per_page, sort: filters.sort })

  return (
    <AppLayout>
      <Head title="العملاء" />

      <div className="px-4 pb-12 pt-4 sm:px-6 sm:pb-14 sm:pt-[22px]">
        <PageHead
          icon={<Users />}
          title="العملاء"
          sub={officeEmpty ? 'لم يُسجَّل أي عميل بعد — كل قضية تبدأ بعميل.' : <Sentence summary={summary} />}
          actions={can('clients.create') && (
            <Link href="/clients/create" className={btn('primary')}>
              <UserPlus aria-hidden="true" />
              عميل جديد
            </Link>
          )}
        />

        <section aria-label="قائمة العملاء" className="flex min-w-0 flex-col rounded-xl border border-line bg-white shadow-card">
          <LensTabs
            label="نوع العميل"
            active={filters.type ?? 'all'}
            onSelect={(k) => apply({ type: k === 'all' ? null : k })}
            hideCounts={officeEmpty}
            tabs={[
              { key: 'all', label: 'الكل', count: typeCounts.all },
              { key: 'company', label: 'الشركات', icon: <Building2 className="size-3.5" aria-hidden="true" />, count: typeCounts.company },
              { key: 'individual', label: 'الأفراد', icon: <UserIcon className="size-3.5" aria-hidden="true" />, count: typeCounts.individual },
            ]}
          />

          {officeEmpty ? (
            <ListEmpty
              icon={<Users />}
              title="لا عملاء بعد"
              actions={can('clients.create') && (
                <Link href="/clients/create" className={btn('primary', 'sm')}>
                  <UserPlus aria-hidden="true" />
                  تسجيل أول عميل
                </Link>
              )}
            >
              العميل هو أول ملف في المكتب: من صفحته تُفتح قضاياه وتُتابَع جلساته ومستحقاته.
            </ListEmpty>
          ) : (
            <>
              <ListToolbar>
                <SearchInput
                  value={filters.search}
                  onSearch={(term) => apply({ search: term })}
                  label="البحث في العملاء"
                  placeholder="الاسم، اسم الشركة، السجل التجاري، الرقم الضريبي، الهوية، الجوال أو البريد…"
                />
                <FilterSelect label="المدينة" value={filters.city ?? ''} onChange={(v) => apply({ city: v })}>
                  <option value="">كل المدن</option>
                  {cities.map((c) => <option key={c.value} value={c.value}>{c.name}</option>)}
                </FilterSelect>
                <FilterSelect label="الحالة" value={filters.status ?? ''} onChange={(v) => apply({ status: v })}>
                  <option value="">كل الحالات</option>
                  {statuses.map((s) => <option key={s.value} value={s.value}>{s.name}</option>)}
                </FilterSelect>
                <FilterSelect label="ترتيب" value={filters.sort} onChange={(v) => apply({ sort: v })}>
                  {sorts.map((s) => <option key={s} value={s}>{SORT_LABEL[s] ?? s}</option>)}
                </FilterSelect>
              </ListToolbar>

              <QuickChips chips={chips} active={(filters.quick as QuickKey | null) ?? null} onToggle={(k) => apply({ quick: k })} />

              <AppliedBar
                chips={applied}
                onClearAll={clearAll}
                range={{ from: clients.from, to: clients.to, total: clients.total }}
                unit={CLIENTS_GEN}
              />

              <div aria-busy={fetching} className={cn('transition-opacity duration-150', fetching && 'opacity-50')}>
                {clients.data.length === 0 ? (
                  <ListEmpty
                    icon={<Search />}
                    title="لا عملاء مطابقون"
                    actions={(
                      <button type="button" onClick={clearAll} className={btn('ghost', 'sm')}>
                        <X aria-hidden="true" />
                        مسح كل عوامل التصفية
                      </button>
                    )}
                  >
                    لم يطابق أي عميل البحث والشرائح الحالية. البحث يشمل الاسم واسم الشركة والسجل التجاري والرقم الضريبي والهوية والجوال والبريد.
                  </ListEmpty>
                ) : (
                  <div className="overflow-x-auto max-[760px]:overflow-visible">
                    <table className={LIST_TABLE}>
                      <thead className={LIST_THEAD}>
                        <tr>
                          <th scope="col" className={LIST_TH}>العميل</th>
                          <th scope="col" className={LIST_TH}>التواصل</th>
                          {access.cases && <th scope="col" className={LIST_TH}>القضايا والجلسات</th>}
                          {access.finance && <th scope="col" className={LIST_TH}>المستحقات</th>}
                          <th scope="col" className={LIST_TH}>الحالة</th>
                          <th scope="col" className={LIST_TH}><span className="sr-only">إجراءات</span></th>
                        </tr>
                      </thead>
                      <tbody className={LIST_TBODY}>
                        {clients.data.map((c) => (
                          <ClientRowView key={c.id} client={c} access={access} canCreateCase={can('cases.create')} canUpdate={can('clients.update')} />
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {clients.data.length > 0 && (
                <Pager
                  page={clients}
                  unitLabel="عميل"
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

/** «10 عملاء — 5 شركات و5 أفراد · 6 منهم لهم قضايا نشطة · مستحقات …» */
function Sentence({ summary }: { summary: ClientDirectorySummary }) {
  const fin = summary.finance

  return (
    <>
      <b>{countNoun(summary.total, CLIENTS)}</b>
      {' — '}{countNoun(summary.companies, COMPANIES)} و{countNoun(summary.individuals, PEOPLE)}
      {summary.withActive !== null && summary.withActive > 0 && (
        <> · <b dir="ltr">{summary.withActive}</b> منهم لهم قضايا نشطة</>
      )}
      {fin && fin.outstanding > 0 && (
        <>
          {' · مستحقات غير محصّلة '}
          <b dir="ltr" className="tabular-nums">{formatAmount(fin.outstanding)}</b> ر.س لدى {countNoun(fin.clients, CLIENTS_GEN)}
          {fin.overdue > 0 && (
            <>، منها <b dir="ltr" className="tabular-nums !text-danger">{formatAmount(fin.overdue)}</b> متأخرة</>
          )}
        </>
      )}
    </>
  )
}

/** The next hearing, as a clerk would say it: «غداً · الأربعاء 14 أكتوبر 09:30». */
function nextHearing(next: { date: string; time: string; days: number }) {
  if (next.days === 0) return <>اليوم · الساعة <span dir="ltr">{next.time}</span></>
  if (next.days === 1) return <>غداً · {formatWeekdayDay(next.date)} <span dir="ltr">{next.time}</span></>
  return <>{formatWeekdayDay(next.date)} · {relativeDays(next.days)}</>
}

function ClientRowView({ client: c, access, canCreateCase, canUpdate }: {
  client: ClientRow
  access: Props['access']
  canCreateCase: boolean
  canUpdate: boolean
}) {
  const company = c.type === 'company'
  const status = clientStatus(c.status)
  const missed = c.hearings?.missed ?? 0
  const href = `/clients/${c.id}`
  const td = cn(LIST_TD, missed > 0 && LIST_TD_DANGER)

  return (
    <tr onClick={() => router.visit(href)} className={cn(LIST_TR, missed > 0 && LIST_TR_DANGER)}>
      <td data-l="العميل" className={cn(td, LIST_TD_MAIN)}>
        <div className="flex min-w-0 items-center gap-3 max-[760px]:mt-0.5">
          <span aria-hidden="true" className={cn(
            'grid size-[38px] shrink-0 place-items-center rounded-[10px] border',
            company ? 'border-gold-100 bg-gold-50 text-gold-700' : 'border-navy-100 bg-navy-50 text-navy-700',
          )}>
            {company ? <Building2 className="size-[18px]" /> : <UserIcon className="size-[18px]" />}
          </span>
          <div className="min-w-0">
            <Link href={href} onClick={(e) => e.stopPropagation()} className="block truncate rounded font-bold text-ink hover:text-navy-700 hover:underline hover:underline-offset-[3px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-500/70">
              {c.name}
            </Link>
            <span className="block truncate text-[12px] text-subtle">
              {company
                ? [c.city, c.authorized_person && `المفوَّض: ${c.authorized_person}`].filter(Boolean).join(' · ')
                : ['فرد', c.city, c.since && `عميل منذ ${formatDay(c.since)}`].filter(Boolean).join(' · ')}
            </span>
          </div>
        </div>
      </td>

      <td data-l="التواصل" className={td}>
        <a href={`tel:${c.phone}`} dir="ltr" onClick={(e) => e.stopPropagation()} className="block text-right font-bold tabular-nums text-ink hover:text-navy-700 hover:underline">{c.phone}</a>
        <a href={`mailto:${c.email}`} dir="ltr" onClick={(e) => e.stopPropagation()} className="block max-w-[220px] truncate text-right text-[12px] text-subtle hover:text-navy-700 hover:underline">{c.email}</a>
      </td>

      {access.cases && (
        <td data-l="القضايا والجلسات" className={td}>
          <CasesCell client={c} />
        </td>
      )}

      {access.finance && (
        <td data-l="المستحقات" className={td}>
          <BalanceCell balance={c.balance ?? null} />
        </td>
      )}

      <td data-l="الحالة" className={td}>
        <div className="flex flex-col items-start gap-1">
          <Pill tone={status.tone}>{status.label}</Pill>
          <span className={cn('inline-flex items-center gap-1 whitespace-nowrap text-[11.5px] font-bold', c.portal ? 'text-gold-700' : 'text-faint')}>
            <Globe className="size-[13px]" aria-hidden="true" />
            {c.portal ? 'البوابة مفعّلة' : 'البوابة معطّلة'}
          </span>
        </div>
      </td>

      <td className={cn(td, 'max-[760px]:pt-2')} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-end gap-1 max-[760px]:justify-start">
          <a href={`tel:${c.phone}`} aria-label={`اتصال بـ${c.name}`} className={ICON_ACTION}>
            <Phone className="size-4" aria-hidden="true" />
          </a>
          <Dropdown
            label={`إجراءات ${c.name}`}
            trigger={<Ellipsis className="size-4" aria-hidden="true" />}
            triggerClassName={ICON_ACTION}
            panelClassName="min-w-[230px] p-1.5"
          >
            {() => (
              <>
                <Link role="menuitem" href={`/clients/${c.id}`} className={MENU_ITEM_CLASS}>
                  <FolderOpen className="size-4 text-subtle" aria-hidden="true" />فتح الملف
                </Link>
                {canCreateCase && (
                  <Link role="menuitem" href={`/cases/create?client_id=${c.id}`} className={MENU_ITEM_CLASS}>
                    <Plus className="size-4 text-subtle" aria-hidden="true" />قضية جديدة لهذا العميل
                  </Link>
                )}
                {c.can.legalFile && (
                  <Link role="menuitem" href={`/advisory/companies/${c.id}`} className={MENU_ITEM_CLASS}>
                    <Briefcase className="size-4 text-subtle" aria-hidden="true" />الملف القانوني
                  </Link>
                )}
                {canUpdate && (
                  <>
                    <div role="separator" className="mx-1 my-1.5 h-px bg-line-2" />
                    <Link role="menuitem" href={`/clients/${c.id}/edit`} className={MENU_ITEM_CLASS}>
                      <Pencil className="size-4 text-subtle" aria-hidden="true" />تعديل البيانات
                    </Link>
                  </>
                )}
              </>
            )}
          </Dropdown>
        </div>
      </td>
    </tr>
  )
}

function CasesCell({ client: c }: { client: ClientRow }) {
  const cases = c.cases
  if (!cases) return null

  const next = c.hearings?.next ?? null
  const missed = c.hearings?.missed ?? 0
  const total = cases.active + cases.closed

  return (
    <div className="flex flex-col items-start">
      {cases.active > 0 ? (
        <div className="whitespace-nowrap text-[13px] text-ink-2">
          <b dir="ltr" className="tabular-nums text-ink">{cases.active}</b> {cases.active === 2 ? 'نشطتان' : 'نشطة'}
          {cases.closed > 0 && <span className="text-subtle"> من <span dir="ltr">{total}</span></span>}
        </div>
      ) : cases.closed > 0 ? (
        <div className="whitespace-nowrap text-[13px] text-subtle">
          {countNoun(cases.closed, CLOSED_CASES)}{cases.closed === 1 && cases.outcome ? ` · ${cases.outcome}` : ''}
        </div>
      ) : (
        <div className="text-[13px] text-subtle">لا قضايا</div>
      )}

      {next && (
        <div className={cn('mt-0.5 flex items-center gap-[5px] whitespace-nowrap text-[12px]', next.days <= 7 ? 'font-bold text-gold-700' : 'text-subtle')}>
          <Gavel className="size-[13px] text-gold-600" aria-hidden="true" />
          {nextHearing(next)}
        </div>
      )}

      {missed > 0 && (
        <span className="mt-1">
          <Pill tone="danger">{missed === 1 ? 'جلسة بانتظار المحضر' : `${missed} جلسات بانتظار المحضر`}</Pill>
        </span>
      )}
    </div>
  )
}

function BalanceCell({ balance }: { balance: NonNullable<ClientRow['balance']> | null }) {
  if (!balance) return <span className="text-subtle">—</span>

  const whole = balance.overdue > 0 && Math.abs(balance.overdue - balance.total) < 0.005

  return (
    <div>
      <span dir="ltr" className="font-extrabold tabular-nums text-ink">{formatAmount(balance.total)}</span>
      <small className="text-[0.78em] font-bold text-subtle"> ر.س</small>
      {balance.overdue > 0 ? (
        <span className="block whitespace-nowrap text-[12px] font-bold text-danger">
          {whole ? 'متأخر بالكامل' : <>متأخر <span dir="ltr" className="tabular-nums">{formatAmount(balance.overdue)}</span></>}
          {balance.overdueDays !== null && ` · ${lateBy(balance.overdueDays)}`}
        </span>
      ) : balance.nextDueDays !== null ? (
        <span className={cn('block whitespace-nowrap text-[12px] font-bold', balance.nextDueDays <= 7 ? 'text-warning' : 'text-subtle')}>
          {balance.partial ? 'مسدّدة جزئياً · ' : ''}{dueIn(balance.nextDueDays)}
        </span>
      ) : null}
    </div>
  )
}
