import type { ReactNode } from 'react'
import { Deferred, Head, Link } from '@inertiajs/react'
import {
  Briefcase, Building2, CalendarClock, CalendarDays, CalendarPlus, ChevronLeft, Copy, Ellipsis,
  FilePenLine, Gavel, Globe, Info, LayoutDashboard, Mail, MapPin, Pencil, Phone, Plus, Receipt, Scale,
  User as UserIcon, UserCheck, Wallet,
} from 'lucide-react'
import AppLayout from '@/Layouts/AppLayout'
import { Card, CardHead, EmptyBlock, Pill } from '@/Components/dashboard/kit'
import { Masthead, Marker, type RegistryItem } from '@/Components/record/Masthead'
import { AttentionList, type AttentionItem } from '@/Components/record/AttentionList'
import { PanelSkeleton, RecordPanel, RecordTabs, type RecordTab } from '@/Components/record/RecordTabs'
import { useTabs, type TabDef } from '@/Components/advisory/TabStrip'
import { Dropdown, MENU_ITEM_CLASS } from '@/Components/shell/Dropdown'
import { OpenCaseCard } from '@/Components/clients/OpenCaseCard'
import { UpcomingList } from '@/Components/clients/UpcomingList'
import { ClientCasesTab } from '@/Components/clients/ClientCasesTab'
import { ClientFinanceTab } from '@/Components/clients/ClientFinanceTab'
import { ClientPortalTab } from '@/Components/clients/ClientPortalTab'
import type { SessionInfo } from '@/Components/shared/SessionManager'
import { btn, TEXT_LINK } from '@/Components/ui/buttonStyles'
import { clientStatus } from '@/lib/statuses'
import { notify } from '@/lib/notify'
import {
  countNoun, formatAmount, formatDay, formatDayShort, formatWeekdayDay, lateBy, relativeDays,
} from '@/lib/format'
import { cn } from '@/lib/utils'
import type { PageProps } from '@/types/inertia'
import type {
  CaseListRow, ClientAbilities, ClientFileSummary, ClientFinanceTab as FinanceData, ClientIdentity,
} from '@/types/clients'

interface Props extends PageProps {
  client: ClientIdentity
  summary: ClientFileSummary
  can: ClientAbilities
  /** Deferred — absent without `cases.view`, `undefined` while in flight. */
  cases?: CaseListRow[]
  /** Deferred — absent without office-wide finance. */
  finance?: FinanceData
  /** Deferred — absent without `clients.manageSessions`. */
  sessions?: SessionInfo[]
}

type TabKey = 'overview' | 'cases' | 'finance' | 'portal'

const ACTIVE_CONTRACTS = { one: 'عقد نشط واحد', two: 'عقدين نشطين', few: 'عقود نشطة', many: 'عقداً نشطاً' }

export default function ClientShow({ client, summary, can, cases, finance, sessions }: Props) {
  const company = client.type === 'company'
  const status = clientStatus(client.status)
  const counts = summary.counts
  const money = summary.money

  const tabs: (RecordTab<TabKey> & TabDef<TabKey>)[] = [
    { key: 'overview', label: 'نظرة عامة', icon: <LayoutDashboard aria-hidden="true" /> },
    ...(counts.cases ? [{ key: 'cases' as const, label: 'القضايا', icon: <Scale aria-hidden="true" />, count: counts.cases.total }] : []),
    ...(money ? [{
      key: 'finance' as const, label: 'المالية', icon: <Wallet aria-hidden="true" />,
      count: counts.overdue ? counts.overdue : undefined, danger: true,
    }] : []),
    { key: 'portal', label: 'البوابة والأجهزة', icon: <Globe aria-hidden="true" /> },
  ]
  const { tab, openTab } = useTabs<TabKey>(tabs, 'overview')

  // The nearest hearing within a week earns a line on the cover.
  const soon = summary.upcoming.find((u) => u.kind === 'hearing')
  const soonDays = soon ? daysBetween(summary.now.slice(0, 10), soon.date) : null

  const meta = [
    company && client.authorized_person
      ? { key: 'sign', icon: <UserCheck aria-hidden="true" />, text: `المفوَّض بالتوقيع: ${client.authorized_person}` }
      : null,
    { key: 'city', icon: <MapPin aria-hidden="true" />, text: client.city },
    client.since ? { key: 'since', icon: <CalendarDays aria-hidden="true" />, text: `عميل منذ ${formatDay(client.since)}` } : null,
    soon && soonDays !== null && soonDays <= 7
      ? { key: 'soon', icon: <Gavel aria-hidden="true" />, text: <>جلسة {relativeDays(soonDays)} الساعة <span dir="ltr">{soon.time}</span></> }
      : null,
  ].filter((m): m is NonNullable<typeof m> => m !== null)

  const registry: RegistryItem[] = company
    ? [
        { label: 'السجل التجاري', value: client.commercial_reg },
        { label: 'الرقم الضريبي', value: client.tax_number },
        { label: 'الجوال', value: client.phone, href: `tel:${client.phone}` },
        { label: 'البريد الإلكتروني', value: client.email, href: `mailto:${client.email}`, mono: false },
      ]
    : [
        { label: 'رقم الهوية الوطنية', value: client.national_id },
        { label: 'الجوال', value: client.phone, href: `tel:${client.phone}` },
        { label: 'البريد الإلكتروني', value: client.email, href: `mailto:${client.email}`, mono: false },
      ]

  const openCases = summary.openCases ?? []
  const singleCase = openCases.length === 1 ? openCases[0].id : null
  const menuItems = [
    can.createHearing && openCases.length > 0 && { key: 'hearing', href: singleCase ? `/hearings/create?case_id=${singleCase}` : '/hearings/create', icon: <CalendarPlus />, label: 'جدولة جلسة في إحدى قضاياه' },
    can.createInvoice && { key: 'invoice', href: `/finance/invoices/create?client_id=${client.id}`, icon: <Receipt />, label: 'إصدار فاتورة' },
    can.createContract && { key: 'contract', href: `/finance/contracts/create?client_id=${client.id}`, icon: <FilePenLine />, label: 'عقد أتعاب جديد' },
  ].filter(Boolean) as { key: string; href: string; icon: ReactNode; label: string }[]

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/clients/${client.id}`)
      notify.success('نُسخ رابط ملف العميل')
    } catch {
      notify.error('تعذّر النسخ')
    }
  }

  return (
    <AppLayout title={client.name}>
      <Head title={client.name} />

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 px-4 pb-12 pt-4 sm:px-6 sm:pb-14 sm:pt-[22px]">
        <Masthead
          icon={company ? <Building2 /> : <UserIcon />}
          iconTone={company ? 'gold' : 'navy'}
          eyebrow={<>ملف عميل · {company ? 'شركة' : 'فرد'}</>}
          title={client.name}
          meta={meta}
          markers={(
            <>
              <Marker tone={status.tone}>{status.label}</Marker>
              <Marker tone={client.portal ? 'gold' : 'neutral'}>{client.portal ? 'البوابة مفعّلة' : 'البوابة معطّلة'}</Marker>
            </>
          )}
          actions={(
            <>
              {can.createCase && (
                <Link href={`/cases/create?client_id=${client.id}`} className={btn('primary')}>
                  <Plus aria-hidden="true" />قضية جديدة لهذا العميل
                </Link>
              )}
              {can.legalFile && (
                <Link href={`/advisory/companies/${client.id}`} className={btn('ghost')}>
                  <Briefcase aria-hidden="true" />الملف القانوني
                </Link>
              )}
              {can.legalRequests && (
                <Link href={`/advisory/requests?client_id=${client.id}`} className={btn('ghost')}>
                  <Briefcase aria-hidden="true" />طلباته القانونية
                </Link>
              )}
              {can.update && (
                <Link href={`/clients/${client.id}/edit`} className={btn('ghost')}>
                  <Pencil aria-hidden="true" />تعديل البيانات
                </Link>
              )}
              <Dropdown
                label="إجراءات أخرى"
                trigger={<Ellipsis className="size-4" aria-hidden="true" />}
                triggerClassName={btn('ghost', 'md', 'w-9 px-0')}
                panelClassName="min-w-[230px] p-1.5"
              >
                {(close) => (
                  <>
                    {menuItems.map((m) => (
                      <Link key={m.key} role="menuitem" href={m.href} className={cn(MENU_ITEM_CLASS, '[&>svg]:size-4 [&>svg]:text-subtle')}>
                        {m.icon}{m.label}
                      </Link>
                    ))}
                    {menuItems.length > 0 && <div role="separator" className="mx-1 my-1.5 h-px bg-line-2" />}
                    <button type="button" role="menuitem" onClick={() => { close(); void copyLink() }} className={MENU_ITEM_CLASS}>
                      <Copy className="size-4 text-subtle" aria-hidden="true" />نسخ رابط الملف
                    </button>
                  </>
                )}
              </Dropdown>
            </>
          )}
          registry={registry}
        />

        <AttentionList id="cl-att" items={attentionItems(summary, can)} />

        <div className="rounded-xl border border-line bg-white shadow-card">
          <RecordTabs label="أقسام ملف العميل" tabs={tabs} active={tab} onSelect={openTab} />

          {tab === 'overview' && (
            <RecordPanel tab="overview">
              <div className="grid grid-cols-1 items-start gap-4 min-[1200px]:grid-cols-[minmax(0,1.62fr)_minmax(0,1fr)]">
                <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
                  {summary.openCases !== null && (
                    <Card weight="soft" labelledBy="cl-open">
                      <CardHead id="cl-open" icon={<Scale className="size-4" />} title="القضايا الجارية" subtitle="أين تقف كل قضية الآن">
                        {(counts.cases?.total ?? 0) > 0 && (
                          <button type="button" onClick={() => openTab('cases')} className={TEXT_LINK}>
                            كل قضايا العميل <ChevronLeft className="size-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </CardHead>
                      {openCases.length === 0 ? (
                        <EmptyBlock
                          icon={<Scale className="size-5" />}
                          title="لا قضايا جارية"
                          action={can.createCase ? { label: 'قضية جديدة لهذا العميل', href: `/cases/create?client_id=${client.id}` } : null}
                        >
                          {(counts.cases?.closed ?? 0) > 0 ? 'كل قضايا العميل مغلقة — تجدها في تبويب «القضايا».' : 'لم تُفتح قضية لهذا العميل بعد.'}
                        </EmptyBlock>
                      ) : (
                        <>
                          {openCases.map((c) => (
                            <OpenCaseCard key={c.id} item={c} clientName={client.name} hearings={summary.access.hearings} tasks={summary.access.tasks} />
                          ))}
                          {(counts.cases?.open ?? 0) > openCases.length && (
                            <div className="border-t border-line-2 px-4 py-2.5 text-[12px] text-subtle">
                              و{countNoun((counts.cases?.open ?? 0) - openCases.length, { one: 'قضية أخرى', two: 'قضيتان أخريان', few: 'قضايا أخرى', many: 'قضية أخرى' })} جارية في تبويب «القضايا».
                            </div>
                          )}
                        </>
                      )}
                    </Card>
                  )}

                  <Card weight="soft" labelledBy="cl-ahead">
                    <CardHead
                      id="cl-ahead"
                      tone="gold"
                      icon={<CalendarClock className="size-4" />}
                      title="القادم لهذا العميل"
                      subtitle={`الجلسات ومواعيد المهام${money ? ' والفواتير' : ''} خلال 30 يوماً`}
                    />
                    {summary.upcoming.length === 0 ? (
                      <EmptyBlock icon={<CalendarClock className="size-5" />} title="لا شيء مجدول خلال 30 يوماً" />
                    ) : (
                      <UpcomingList items={summary.upcoming} now={summary.now} />
                    )}
                  </Card>
                </div>

                <aside className="grid grid-cols-[minmax(0,1fr)] gap-4" aria-label="بيانات العميل">
                  <ContactCard client={client} legalFile={can.legalFile} />

                  {money && (
                    <Card weight="soft" labelledBy="cl-fin">
                      <CardHead id="cl-fin" tone="success" icon={<Wallet className="size-4" />} title="الملف المالي" />
                      <div className="grid grid-cols-3 gap-px border-b border-line-2 bg-line-2">
                        {[
                          { k: 'إجمالي العقود', v: money.contracted, c: 'text-navy-900' },
                          { k: 'المحصّل', v: money.collected, c: 'text-success' },
                          { k: 'المتبقي', v: money.remaining, c: money.remaining > 0 ? 'text-danger' : 'text-navy-900' },
                        ].map((x) => (
                          <div key={x.k} className="min-w-0 bg-white px-3.5 py-2.5">
                            <div className="text-[11.5px] text-muted">{x.k}</div>
                            <div dir="ltr" className={cn('truncate text-right text-[15px] font-extrabold tabular-nums', x.c)}>{formatAmount(x.v)}</div>
                          </div>
                        ))}
                      </div>
                      <div className="grid gap-2 px-4 py-3.5">
                        {money.contracts > 0 ? (
                          <>
                            <MoneyMeter value={money.collected} max={money.contracted} />
                            <div className="text-[12px] text-subtle">
                              حُصّل <b className="text-ink-2"><span dir="ltr">{pct(money.collected, money.contracted)}</span>%</b> من {countNoun(money.contracts, ACTIVE_CONTRACTS)}
                              {money.overdue > 0 && <> · <b className="text-danger"><span dir="ltr">{formatAmount(money.overdue)}</span> متأخرة</b></>}
                            </div>
                          </>
                        ) : (
                          <div className="text-[12px] text-subtle">
                            لا عقود أتعاب نشطة.
                            {money.balance > 0 && <> مستحقات قائمة <b className="text-ink-2" dir="ltr">{formatAmount(money.balance)}</b> ر.س{money.overdue > 0 && <>، منها <b className="text-danger" dir="ltr">{formatAmount(money.overdue)}</b> متأخرة</>}.</>}
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 border-t border-line-2 px-4 py-2.5">
                        <button type="button" onClick={() => openTab('finance')} className={TEXT_LINK}>
                          العقود والفواتير <ChevronLeft className="size-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </Card>
                  )}

                  {can.legalFile && (
                    <Card weight="soft" labelledBy="cl-adv">
                      <CardHead id="cl-adv" tone="gold" icon={<Briefcase className="size-4" />} title="الإدارة القانونية" />
                      <p className="px-4 py-3.5 text-[12.5px] leading-[1.8] text-muted">
                        الطلبات والعقود والممثلون والفريق القانوني تُدار من الملف القانوني للشركة.
                      </p>
                      <div className="border-t border-line-2 px-4 py-2.5">
                        <Link href={`/advisory/companies/${client.id}`} className={TEXT_LINK}>
                          فتح الملف القانوني <ChevronLeft className="size-3.5" aria-hidden="true" />
                        </Link>
                      </div>
                    </Card>
                  )}

                  {client.notes && (
                    <section aria-labelledby="cl-notes" className="rounded-xl border border-line-2 bg-surface-2">
                      <h2 id="cl-notes" className="px-4 pb-1.5 pt-3.5 text-[11px] font-extrabold tracking-[0.04em] text-muted">ملاحظات</h2>
                      <p className="mx-4 mb-3.5 whitespace-pre-line border-s-2 border-gold-500/55 ps-3 text-[13px] leading-[1.85] text-ink">{client.notes}</p>
                    </section>
                  )}
                </aside>
              </div>
            </RecordPanel>
          )}

          {tab === 'cases' && counts.cases && (
            <RecordPanel tab="cases" flush>
              <Deferred data="cases" fallback={<PanelSkeleton rows={Math.min(Math.max(counts.cases.total, 1), 4)} />}>
                <ClientCasesTab
                  rows={cases ?? []}
                  clientId={client.id}
                  clientName={client.name}
                  canOpenList={can.viewCasesList}
                  canCreate={can.createCase}
                />
              </Deferred>
            </RecordPanel>
          )}

          {tab === 'finance' && money && (
            <RecordPanel tab="finance">
              <Deferred data="finance" fallback={<PanelSkeleton rows={4} />}>
                {finance ? <ClientFinanceTab data={finance} clientId={client.id} canCreateContract={can.createContract} canRegisterReceipt={can.registerReceipt} /> : <></>}
              </Deferred>
            </RecordPanel>
          )}

          {tab === 'portal' && (
            <RecordPanel tab="portal">
              <ClientPortalTab client={client} canUpdate={can.update} canManageSessions={can.manageSessions} sessions={sessions} />
            </RecordPanel>
          )}
        </div>
      </div>
    </AppLayout>
  )
}

/** Whole days from one `YYYY-MM-DD` to another. */
function daysBetween(from: string, to: string): number {
  const a = Date.UTC(+from.slice(0, 4), +from.slice(5, 7) - 1, +from.slice(8, 10))
  const b = Date.UTC(+to.slice(0, 4), +to.slice(5, 7) - 1, +to.slice(8, 10))
  return Math.round((b - a) / 86_400_000)
}

function pct(value: number, max: number): number {
  return max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0
}

function MoneyMeter({ value, max }: { value: number; max: number }) {
  const p = pct(value, max)
  return (
    <div role="meter" aria-label="نسبة التحصيل" aria-valuemin={0} aria-valuemax={100} aria-valuenow={p} className="h-1.5 overflow-hidden rounded bg-line-2">
      <span className="block h-full rounded bg-success" style={{ width: `${p}%` }} />
    </div>
  )
}

function ContactCard({ client, legalFile }: { client: ClientIdentity; legalFile: boolean }) {
  const row = 'grid grid-cols-[32px_minmax(0,1fr)] items-center gap-2.5 px-4 py-[9px]'
  const icon = 'grid size-8 place-items-center rounded-lg bg-navy-50 text-navy-700 [&>svg]:size-[15px]'

  return (
    <Card weight="soft" labelledBy="cl-contact">
      <CardHead id="cl-contact" icon={<Phone className="size-4" />} title="التواصل" />
      <div className="grid py-1">
        <a href={`tel:${client.phone}`} className={cn(row, 'hover:bg-navy-25')}>
          <span aria-hidden="true" className={icon}><Phone /></span>
          <span className="min-w-0">
            <span className="block text-[11.5px] text-muted">الجوال — اضغط للاتصال</span>
            <span dir="ltr" className="block truncate text-right text-[13.5px] font-bold text-ink">{client.phone}</span>
          </span>
        </a>
        <a href={`mailto:${client.email}`} className={cn(row, 'hover:bg-navy-25')}>
          <span aria-hidden="true" className={icon}><Mail /></span>
          <span className="min-w-0">
            <span className="block text-[11.5px] text-muted">البريد الإلكتروني</span>
            <span dir="ltr" className="block truncate text-right text-[13.5px] font-bold text-ink">{client.email}</span>
          </span>
        </a>
        {client.authorized_person && (
          <div className={row}>
            <span aria-hidden="true" className={icon}><UserCheck /></span>
            <span className="min-w-0">
              <span className="block text-[11.5px] text-muted">المفوَّض بالتوقيع</span>
              <span className="block truncate text-[13.5px] font-bold text-ink">{client.authorized_person}</span>
            </span>
          </div>
        )}
        {client.contact_name && client.contact_name !== client.authorized_person && (
          <div className={row}>
            <span aria-hidden="true" className={icon}><UserIcon /></span>
            <span className="min-w-0">
              <span className="block text-[11.5px] text-muted">المسؤول لدى الشركة</span>
              <span className="block truncate text-[13.5px] font-bold text-ink">{client.contact_name}</span>
            </span>
          </div>
        )}
      </div>
      {legalFile && (
        <div className="flex flex-wrap items-center gap-1.5 border-t border-line-2 px-4 py-2.5 text-[12px] text-subtle">
          <Info className="size-3.5" aria-hidden="true" />
          «الممثلون» الذين نتعامل معهم يومياً في
          <Link href={`/advisory/companies/${client.id}?tab=contacts`} className={TEXT_LINK}>الملف القانوني</Link>
        </div>
      )}
    </Card>
  )
}

/** «يحتاج متابعة» rows from the server's attention list. */
function attentionItems(summary: ClientFileSummary, can: ClientAbilities): AttentionItem[] {
  return summary.attention.map((a): AttentionItem => {
    if (a.kind === 'hearing') {
      return {
        key: `h-${a.id}`,
        tone: 'danger',
        icon: <Gavel />,
        kind: 'جلسة انقضت دون محضر',
        code: a.case.number ? { label: a.case.number, href: `/cases/${a.case.id}` } : undefined,
        title: { label: a.case.subject ?? 'جلسة', href: a.can.view ? `/hearings/${a.id}` : `/cases/${a.case.id}` },
        meta: <>{formatWeekdayDay(a.date)} · <span dir="ltr">{a.time}</span>{[a.court, a.lawyer].filter(Boolean).map((x) => ` · ${x}`).join('')}</>,
        badge: <Pill tone="danger">{lateBy(a.days)}</Pill>,
        action: a.can.addMinutes ? { label: 'تسجيل المحضر', href: `/hearings/${a.id}/minutes` } : null,
      }
    }

    return {
      key: `i-${a.id}`,
      tone: 'danger',
      icon: <Receipt />,
      kind: 'فاتورة متأخرة',
      code: { label: a.number, href: `/finance/invoices/${a.id}` },
      title: { label: a.label ?? 'فاتورة', href: `/finance/invoices/${a.id}` },
      meta: <><span dir="ltr" className="tabular-nums">{formatAmount(a.amount)}</span> ر.س متبقية · استحقت في {formatDayShort(a.date)}</>,
      badge: <Pill tone="danger">{lateBy(a.days)}</Pill>,
      action: can.registerReceipt ? { label: 'تسجيل سند', href: `/finance/invoices/${a.id}?receipt=1` } : null,
    }
  })
}
