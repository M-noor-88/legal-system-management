import { Deferred, Head, Link, router } from '@inertiajs/react'
import { motion } from 'framer-motion'
import {
  Building2, LayoutGrid, Users, UserCog, Briefcase, FolderOpen, FileCheck, CalendarClock,
  BarChart3,
} from 'lucide-react'
import { useState } from 'react'
import AppLayout from '@/Layouts/AppLayout'
import { PageWrapper } from '@/Components/shared/PageWrapper'
import { Breadcrumb } from '@/Components/shared/Breadcrumb'
import {
  CARD, CARD_QUIET, T, BTN, STACK, RISE, PageShell, RecordMasthead, Marker, Badge,
  SectionLabel, KV, InfoNote, Empty, CopyValue, fmtDate,
} from '@/Components/shared/DetailKit'
import { useConfirm } from '@/Components/ui/ConfirmDialog'
import { TabStrip, TabSkeleton, useTabs, type TabDef } from '@/Components/advisory/TabStrip'
import { CompanyContactDialog } from '@/Components/advisory/CompanyContactDialog'
import { CompanyTeamDialog } from '@/Components/advisory/CompanyTeamDialog'
import { clientStatus } from '@/lib/clients'
import {
  companyRisks, clientLabel, requestStatus, fileSize,
  contractStage, contractExpiryRisk, obligationStatus, obligationDueRisk,
} from '@/lib/advisory'
import { fmtCalendar } from '@/lib/dates'
import { reportError } from '@/lib/reportError'
import { cn } from '@/lib/utils'
import type {
  AdvisoryCompanySummary, AdvisoryContract, Client, ClientContact,
  ClientLegalTeamMember, LegalRequest, Obligation, User,
} from '@/types/models'
import type { PageProps } from '@/types/inertia'

/**
 * One file belonging to this company, normalised on the server from whichever of
 * the three places it lives in — a case, a legal request, or a contract record.
 *
 * `file_path` is deliberately absent: it is a server-side detail, and shipping it
 * invites somebody to build a URL out of it. `download_url` is built server-side
 * because the three sources have three different route shapes.
 */
interface CompanyDocumentRow {
  /** `{source}:{id}` — ids come from three tables, so the prefix guarantees uniqueness. */
  key:          string
  source:       'case' | 'request' | 'contract'
  name:         string
  file_type:    string | null
  file_size:    number | null
  /** Request attachments only; null for the other two sources. */
  is_internal:  boolean | null
  created_at:   string
  ref_label:    string
  ref_href:     string
  download_url: string
}

/** What each source is called, and the tone that separates it at a glance. */
const DOC_SOURCE: Record<CompanyDocumentRow['source'], { label: string; tone: string }> = {
  case:     { label: 'قضية', tone: T.info },
  request:  { label: 'طلب',  tone: 'bg-[#f1ebfb] text-[#7c5cd6]' },
  contract: { label: 'عقد',  tone: T.success },
}

interface Props extends PageProps {
  company:   Client
  cityLabel: string
  summary:   AdvisoryCompanySummary
  can:       { manage: boolean; createRequest: boolean; viewAdmin: boolean; viewReport: boolean }
  /** Deferred — `undefined` until the follow-up request lands. */
  contacts?:        ClientContact[]
  team?:            ClientLegalTeamMember[]
  assignableUsers?: Pick<User, 'id' | 'name'>[]
  requests?:        LegalRequest[]
  documents?:       CompanyDocumentRow[]
  /** S6 — same deferred 'tabs' group as requests/documents, so they ride the
   *  follow-up request that was already being made. */
  contracts?:       AdvisoryContract[]
  obligations?:     Obligation[]
}

type TabKey = 'overview' | 'contacts' | 'team' | 'requests' | 'documents' | 'contracts' | 'obligations'

export default function AdvisoryCompanyShow({
  company, cityLabel, summary, can, contacts, team, assignableUsers, requests, documents,
  contracts, obligations,
}: Props) {
  const { confirm, confirmDialog } = useConfirm()

  const [contactDialog, setContactDialog] = useState<{ open: boolean; contact: ClientContact | null }>(
    { open: false, contact: null },
  )
  const [teamDialog, setTeamDialog] = useState<{ open: boolean; member: ClientLegalTeamMember | null }>(
    { open: false, member: null },
  )

  const status = clientStatus(company.status)
  const label  = clientLabel(company)

  // Counts come from the immediate summary, not from the deferred arrays: a tab
  // badge reading 0 while its data is still in flight is worse than no badge.
  const risks = companyRisks({
    legal_team_count:       summary.teamTotal,
    contacts_count:         summary.contactsTotal,
    overdue_requests_count: summary.requestsOverdue,
  })

  const tabs: TabDef<TabKey>[] = [
    { key: 'overview',    label: 'نظرة عامة',      icon: <LayoutGrid className="size-4" /> },
    { key: 'contacts',    label: 'الممثلون',       icon: <Users className="size-4" />,      count: summary.contactsTotal },
    { key: 'team',        label: 'الفريق القانوني', icon: <UserCog className="size-4" />,    count: summary.teamTotal },
    { key: 'requests',    label: 'الطلبات',         icon: <Briefcase className="size-4" />,  count: summary.requestsTotal },
    { key: 'documents',   label: 'المستندات',       icon: <FolderOpen className="size-4" />, count: summary.documentsTotal },
    // S6 — these two carried a «قريباً» chip until their tables shipped. The
    // counts come from the immediate `summary`, never from the deferred arrays:
    // a badge reading 0 while its data is in flight is worse than no badge.
    { key: 'contracts',   label: 'عقود الشركة',     icon: <FileCheck className="size-4" />,     count: summary.contractsTotal },
    { key: 'obligations', label: 'الالتزامات',      icon: <CalendarClock className="size-4" />, count: summary.obligationsTotal },
  ]

  const { tab, openTab } = useTabs<TabKey>(tabs, 'overview')

  async function removeContact(contact: ClientContact) {
    const ok = await confirm({
      title: `حذف الممثل «${contact.name}»؟`,
      message: contact.is_primary
        ? 'هذا هو الممثل الرئيسي — سيُرقّى أقدم ممثل متبقٍّ مكانه تلقائياً. الطلبات المنسوبة إليه تحتفظ بها كمرجع تاريخي.'
        : 'يُحذف الممثل من قائمة الشركة. الطلبات المنسوبة إليه تحتفظ بها كمرجع تاريخي.',
      confirmLabel: 'حذف الممثل',
      tone: 'danger',
    })
    if (ok) {
      router.delete(`/advisory/companies/${company.id}/contacts/${contact.id}`, {
        preserveScroll: true,
        onError: reportError,
      })
    }
  }

  async function removeMember(member: ClientLegalTeamMember) {
    const ok = await confirm({
      title: `إزالة «${member.user?.name ?? 'العضو'}» من الفريق؟`,
      message: 'سيفقد الوصول إلى الملف القانوني لهذه الشركة إن كان نطاق صلاحيته «المُسند إليه فقط».',
      confirmLabel: 'إزالة من الفريق',
      tone: 'danger',
    })
    if (ok) {
      router.delete(`/advisory/companies/${company.id}/team/${member.id}`, {
        preserveScroll: true,
        onError: reportError,
      })
    }
  }

  return (
    <AppLayout>
      <Head title={label} />
      <PageWrapper>
        <PageShell>
          <Breadcrumb
            items={[
              { label: 'الرئيسية', href: '/dashboard' },
              { label: 'الشركات', href: '/advisory/companies' },
              { label },
            ]}
          />

          <motion.div variants={STACK} initial="initial" animate="animate" className="space-y-5">

            {/* ── File cover ────────────────────────────────────────────── */}
            <motion.div variants={RISE}>
              <RecordMasthead
                icon={<Building2 className="size-6" />}
                iconTone={T.gold}
                eyebrow="الملف القانوني للشركة"
                title={label}
                meta={
                  <>
                    <span>{cityLabel}</span>
                    <span>عميل منذ {fmtDate(company.created_at)}</span>
                    {company.phone && <span dir="ltr">{company.phone}</span>}
                  </>
                }
                markers={
                  <>
                    <Marker tone={status.tone}>{status.label}</Marker>
                    {risks.map((r) => <Marker key={r.key} tone={r.tone}>{r.label}</Marker>)}
                  </>
                }
                actions={
                  <>
                    {can.createRequest && (
                      <Link
                        href={`/advisory/requests/create?client_id=${company.id}`}
                        className={cn(BTN.gold, 'px-3.5 py-2 text-[13px]')}
                      >
                        <Briefcase className="size-4" />
                        طلب جديد
                      </Link>
                    )}
                    {can.viewReport && (
                      <Link
                        href={`/advisory/reports?client=${company.id}`}
                        className={cn(BTN.ghost, 'px-3.5 py-2 text-[13px]')}
                      >
                        <BarChart3 className="size-4" />
                        تقرير الشركة
                      </Link>
                    )}
                    {can.viewAdmin && (
                      <Link href={`/clients/${company.id}`} className={cn(BTN.ghost, 'px-3.5 py-2 text-[13px]')}>
                        <FolderOpen className="size-4" />
                        الملف الإداري
                      </Link>
                    )}
                  </>
                }
              >
                {/* Registry strip — the identifiers staff transcribe onto filings */}
                <div className="text-[11px] font-bold tracking-[0.08em] text-[#5b6677]">بيانات المنشأة</div>
                <div className="mt-3 grid gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
                  <Registry label="السجل التجاري" value={company.commercial_reg} />
                  <Registry label="الرقم الضريبي" value={company.tax_number} />
                  <div className="min-w-0">
                    <div className="mb-1 text-[11.5px] font-semibold text-[#5b6677]">المفوَّض بالتوقيع</div>
                    <CopyValue value={company.authorized_person} mono={false} ariaLabel="المفوَّض بالتوقيع" />
                    {/* The one line that stops the two concepts blurring. */}
                    <p className="mt-1 text-[11px] leading-relaxed text-[#a8b0be]">
                      كما في السجل التجاري — لإسناد الطلبات استخدم «الممثلين».
                    </p>
                  </div>
                </div>
              </RecordMasthead>
            </motion.div>

            {/* ── Contextual banners — only when there is something to fix ── */}
            {risks.map((risk) => (
              <motion.div key={risk.key} variants={RISE}>
                <InfoNote tone={risk.tone} icon={<UserCog className="size-[18px]" />}>
                  {risk.detail}
                  {can.manage && risk.key === 'no_contacts' && (
                    <button
                      type="button"
                      onClick={() => { openTab('contacts'); setContactDialog({ open: true, contact: null }) }}
                      className="me-1 ms-1 rounded font-bold underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9a227]/45"
                    >
                      أضف ممثلاً
                    </button>
                  )}
                  {can.manage && risk.key === 'no_team' && (
                    <button
                      type="button"
                      onClick={() => { openTab('team'); setTeamDialog({ open: true, member: null }) }}
                      className="me-1 ms-1 rounded font-bold underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9a227]/45"
                    >
                      عيّن الفريق
                    </button>
                  )}
                </InfoNote>
              </motion.div>
            ))}

            {company.status !== 'active' && summary.requestsOpen > 0 && (
              <motion.div variants={RISE}>
                <InfoNote tone={T.warning} icon={<Building2 className="size-[18px]" />}>
                  حساب هذه الشركة «{status.label}» بينما لديها {summary.requestsOpen} طلباً مفتوحاً — راجع وضع التعامل معها.
                </InfoNote>
              </motion.div>
            )}

            {/* ── Tabs ─────────────────────────────────────────────────────── */}
            <motion.div variants={RISE} className={cn(CARD, 'overflow-hidden')}>
              <TabStrip tabs={tabs} active={tab} onSelect={openTab} label="أقسام ملف الشركة" />

              {tab === 'overview' && (
                <div className="grid grid-cols-1 gap-5 p-5 lg:grid-cols-3">
                  <div className="space-y-5 lg:col-span-2">
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                      <Figure label="طلبات مفتوحة"   value={summary.requestsOpen}       tone={T.info} />
                      <Figure label="متأخرة"          value={summary.requestsOverdue}    tone={T.danger} />
                      <Figure label="غير مُسنَدة"      value={summary.requestsUnassigned} tone={T.warning} />
                      <Figure label="قضايا"           value={summary.casesTotal}         tone={T.neutral} />
                    </div>

                    <div className="grid grid-cols-[repeat(auto-fit,minmax(190px,1fr))] gap-x-6 gap-y-5">
                      <KV label="الاسم في السجل">{company.name}</KV>
                      <KV label="المدينة">{cityLabel}</KV>
                      <KV label="الهاتف"><span dir="ltr" className="block text-right">{company.phone ?? '—'}</span></KV>
                      <KV label="البريد الإلكتروني"><span dir="ltr" className="block truncate text-right">{company.email ?? '—'}</span></KV>
                      <KV label="بوابة العميل">{company.portal_active ? 'مفعّلة' : 'معطّلة'}</KV>
                      <KV label="إجمالي الطلبات">
                        <span dir="ltr" className="block text-right tabular-nums">{summary.requestsTotal}</span>
                      </KV>
                    </div>
                  </div>

                  <div className="lg:col-span-1">
                    <div className={cn(CARD_QUIET, 'overflow-hidden')}>
                      <SectionLabel>ملاحظات</SectionLabel>
                      <div className="px-5 pb-5 pt-1">
                        {company.notes
                          ? <p className="whitespace-pre-line text-[13px] leading-relaxed text-[#1c2434]">{company.notes}</p>
                          : <p className="text-[13px] text-[#8a94a6]">لا ملاحظات على هذا العميل.</p>}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {tab === 'contacts' && (
                <div className="p-5">
                  <SectionHead
                    text="الأشخاص الذين نتعامل معهم داخل الشركة. الممثل الرئيسي يُقترح تلقائياً عند تسجيل طلب جديد."
                    action={can.manage && (
                      <button
                        type="button"
                        onClick={() => setContactDialog({ open: true, contact: null })}
                        className={cn(BTN.ghost, 'px-3.5 py-2 text-[13px]')}
                      >
                        <Users className="size-4" />
                        إضافة ممثل
                      </button>
                    )}
                  />

                  <Deferred data="contacts" fallback={<TabSkeleton rows={3} />}>
                    {!contacts?.length ? (
                      <Empty
                        icon={<Users className="size-7" />}
                        title="لا ممثلون مسجّلون"
                        description="بلا ممثلين لا يمكن نسبة طلبات هذه الشركة إلى شخص بعينه — أضف أول ممثل لتفعيل ذلك."
                      />
                    ) : (
                      <ul className="space-y-2">
                        {contacts.map((c) => (
                          <li key={c.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-[#eef1f6] bg-[#fafbfd] p-3">
                            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#16233f]/[0.07] text-[12px] font-bold text-[#1e2f54] ring-1 ring-inset ring-[#16233f]/10">
                              {c.name.trim().charAt(0) || '؟'}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-[13.5px] font-bold text-[#1c2434]">{c.name}</span>
                                {c.is_primary && (
                                  <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-bold', T.gold)}>رئيسي</span>
                                )}
                              </div>
                              <div className="mt-0.5 flex flex-wrap items-center gap-x-4 text-[12px] text-[#8a94a6]">
                                <span>{c.position ?? '—'}</span>
                                {c.phone && <span dir="ltr">{c.phone}</span>}
                                {c.email && <span dir="ltr" className="truncate">{c.email}</span>}
                              </div>
                            </div>
                            {can.manage && (
                              <div className="flex items-center gap-1">
                                <RowButton
                                  label={`تعديل ${c.name}`}
                                  onClick={() => setContactDialog({ open: true, contact: c })}
                                >
                                  تعديل
                                </RowButton>
                                <RowButton label={`حذف ${c.name}`} danger onClick={() => void removeContact(c)}>
                                  حذف
                                </RowButton>
                              </div>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </Deferred>
                </div>
              )}

              {tab === 'team' && (
                <div className="p-5">
                  <SectionHead
                    text="أعضاء المكتب المسؤولون عن هذه الشركة. العضوية هنا هي ما يمنح الوصول إلى ملفها القانوني."
                    action={can.manage && (
                      <button
                        type="button"
                        onClick={() => setTeamDialog({ open: true, member: null })}
                        className={cn(BTN.ghost, 'px-3.5 py-2 text-[13px]')}
                      >
                        <UserCog className="size-4" />
                        إضافة عضو
                      </button>
                    )}
                  />

                  <Deferred data={['team', 'assignableUsers']} fallback={<TabSkeleton rows={2} />}>
                    {!team?.length ? (
                      <Empty
                        icon={<UserCog className="size-7" />}
                        title="لا فريق قانوني معيّن"
                        description="بلا فريق لا يملك أحد في المكتب هذه الشركة، ولن تصل تنبيهاتها إلى مسؤول بعينه."
                      />
                    ) : (
                      <ul className="space-y-2">
                        {team.map((m) => (
                          <li key={m.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-[#eef1f6] bg-[#fafbfd] p-3">
                            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#16233f]/[0.07] text-[12px] font-bold text-[#1e2f54] ring-1 ring-inset ring-[#16233f]/10">
                              {m.user?.name?.trim().charAt(0) || '؟'}
                            </span>
                            <div className="min-w-0 flex-1">
                              <span className="block text-[13.5px] font-bold text-[#1c2434]">{m.user?.name ?? '—'}</span>
                              <span className="mt-0.5 block text-[12px] text-[#8a94a6]">{m.role_in_team ?? 'بلا دور محدد'}</span>
                            </div>
                            {can.manage && (
                              <div className="flex items-center gap-1">
                                <RowButton
                                  label={`تعديل دور ${m.user?.name ?? 'العضو'}`}
                                  onClick={() => setTeamDialog({ open: true, member: m })}
                                >
                                  الدور
                                </RowButton>
                                <RowButton label={`إزالة ${m.user?.name ?? 'العضو'}`} danger onClick={() => void removeMember(m)}>
                                  إزالة
                                </RowButton>
                              </div>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </Deferred>
                </div>
              )}

              {tab === 'requests' && (
                <div className="p-5">
                  <SectionHead
                    text={`أحدث طلبات هذه الشركة${summary.requestsTotal > 15 ? ` — من أصل ${summary.requestsTotal}` : ''}.`}
                    action={
                      <Link
                        href={`/advisory/requests?client_id=${company.id}`}
                        className={cn(BTN.ghost, 'px-3.5 py-2 text-[13px]')}
                      >
                        <Briefcase className="size-4" />
                        كل الطلبات
                      </Link>
                    }
                  />

                  <Deferred data="requests" fallback={<TabSkeleton rows={4} />}>
                    {!requests?.length ? (
                      <Empty
                        icon={<Briefcase className="size-7" />}
                        title="لا طلبات قانونية"
                        description="لم تسجّل هذه الشركة أي طلب بعد."
                      />
                    ) : (
                      <div className="overflow-x-auto rounded-xl border border-[#e3e8f0]">
                        <table className="w-full text-right">
                          <thead>
                            <tr className="border-b border-[#e3e8f0] bg-[#f7f9fc] text-[12px] text-[#8a94a6]">
                              <th scope="col" className="px-4 py-2.5 font-semibold">الطلب</th>
                              <th scope="col" className="px-3 py-2.5 font-semibold">الحالة</th>
                              <th scope="col" className="px-3 py-2.5 font-semibold">المُسند إليه</th>
                              <th scope="col" className="px-4 py-2.5 font-semibold">الاستحقاق</th>
                            </tr>
                          </thead>
                          <tbody>
                            {requests.map((r) => (
                              <tr key={r.id} className="border-b border-[#eef1f6] last:border-0 hover:bg-[#f9fbfd]">
                                <td className="px-4 py-3">
                                  <Link
                                    href={`/advisory/requests/${r.id}`}
                                    className="block rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9a227]/45"
                                  >
                                    <span dir="ltr" className="block text-right font-mono text-[12px] font-bold text-[#1e2f54]">
                                      {r.request_number}
                                    </span>
                                    <span className="mt-0.5 block max-w-[280px] truncate text-[13px] text-[#1c2434]">
                                      {r.subject}
                                    </span>
                                  </Link>
                                </td>
                                <td className="whitespace-nowrap px-3 py-3">
                                  <span className={cn('inline-flex items-center rounded-full px-2.5 py-1 text-[12px] font-bold', requestStatus(r.status).tone)}>
                                    {requestStatus(r.status).label}
                                  </span>
                                </td>
                                <td className="px-3 py-3 text-[13px] text-[#5b6677]">
                                  {r.assignee?.name ?? <span className="text-[#d24a4a]">غير مُسنَد</span>}
                                </td>
                                <td className="whitespace-nowrap px-4 py-3">
                                  <span dir="ltr" className="block text-right text-[13px] tabular-nums text-[#1c2434]">
                                    {r.due_date ? fmtCalendar(r.due_date, { year: 'numeric', month: 'short', day: 'numeric' }) : '—'}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </Deferred>
                </div>
              )}

              {tab === 'documents' && (
                <div className="p-5">
                  <SectionHead
                    text={`كل ملفات هذه الشركة في مكان واحد — مستندات قضاياها ومرفقات طلباتها ونسخ عقودها، بالأحدث${
                      summary.documentsTotal > 15 ? ` — من أصل ${summary.documentsTotal}` : ''
                    }`}
                  />

                  <Deferred data="documents" fallback={<TabSkeleton rows={3} />}>
                    {!documents?.length ? (
                      <Empty
                        icon={<FolderOpen className="size-7" />}
                        title="لا مستندات"
                        // The empty state names the SCOPE, not just the absence:
                        // the page's gate is legal-team membership, but attachments
                        // follow the request's assignee and case documents follow
                        // the case's lawyer. A team member seeing nothing here is
                        // the policy working, not the page breaking.
                        description="لا ملفات ظاهرة لك على هذه الشركة. تُرفع الملفات من صفحة القضية أو الطلب أو العقد — وترى منها ما تسمح به صلاحيتك على كل سجل."
                      />
                    ) : (
                      <ul className="space-y-2">
                        {documents.map((d) => {
                          const source = DOC_SOURCE[d.source]

                          return (
                            <li key={d.key} className="flex flex-wrap items-center gap-3 rounded-lg border border-[#eef1f6] bg-[#fafbfd] p-3">
                              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#16233f]/[0.06] text-[#27406f]">
                                <FolderOpen className="size-4" />
                              </span>

                              <div className="min-w-0 flex-1">
                                <span className="flex flex-wrap items-center gap-2">
                                  <span className="truncate text-[13.5px] font-semibold text-[#1c2434]">{d.name}</span>
                                  {/* Internal drafts belong on an office screen —
                                      but marked, so nobody mistakes one for
                                      something the company has already seen. */}
                                  {d.is_internal && <Badge tone={T.warning}>داخلي</Badge>}
                                </span>

                                <span className="mt-0.5 flex flex-wrap items-center gap-2 text-[12px] text-[#8a94a6]">
                                  <Link
                                    href={d.ref_href}
                                    className="rounded transition-colors hover:text-[#b8902a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9a227]/45"
                                  >
                                    <span dir="ltr" className="font-mono">{d.ref_label}</span>
                                  </Link>
                                  <span aria-hidden="true">·</span>
                                  <span>{fileSize(d.file_size)}</span>
                                  <span aria-hidden="true">·</span>
                                  <span dir="ltr">{fmtDate(d.created_at)}</span>
                                </span>
                              </div>

                              <Badge tone={source.tone}>{source.label}</Badge>

                              <a href={d.download_url} className={cn(BTN.ghost, 'px-3 py-1.5 text-[12.5px]')}>
                                تنزيل
                              </a>
                            </li>
                          )
                        })}
                      </ul>
                    )}
                  </Deferred>
                </div>
              )}

              {tab === 'contracts' && (
                <div className="p-5">
                  <SectionHead
                    text={`عقود هذه الشركة${summary.contractsTotal > 15 ? ` — من أصل ${summary.contractsTotal}` : ''}، بالأقرب انتهاءً. العقود المؤرشفة غير معدودة.`}
                    action={
                      <Link
                        href={`/advisory/contracts?client_id=${company.id}`}
                        className={cn(BTN.ghost, 'px-3.5 py-2 text-[13px]')}
                      >
                        <FileCheck className="size-4" />
                        كل العقود
                      </Link>
                    }
                  />

                  <Deferred data="contracts" fallback={<TabSkeleton rows={3} />}>
                    {!contracts?.length ? (
                      <Empty
                        icon={<FileCheck className="size-7" />}
                        title="لا عقود مسجّلة"
                        description="سجّل عقود هذه الشركة ليتابع النظام مواعيد انتهائها وتجديدها."
                      />
                    ) : (
                      <div className="overflow-x-auto rounded-xl border border-[#e3e8f0]">
                        <table className="w-full text-right">
                          <thead>
                            <tr className="border-b border-[#e3e8f0] bg-[#f7f9fc] text-[12px] text-[#8a94a6]">
                              <th scope="col" className="px-4 py-2.5 font-semibold">العقد</th>
                              <th scope="col" className="px-4 py-2.5 font-semibold">الطرف الآخر</th>
                              <th scope="col" className="px-4 py-2.5 font-semibold">المرحلة</th>
                              <th scope="col" className="px-4 py-2.5 font-semibold">الانتهاء</th>
                            </tr>
                          </thead>
                          <tbody>
                            {contracts.map((c) => {
                              const stage  = contractStage(c.stage)
                              const expiry = contractExpiryRisk(c.end_date, c.stage)
                              return (
                                <tr key={c.id} className="border-b border-[#eef1f6] last:border-0 hover:bg-[#f9fbfd]">
                                  <td className="px-4 py-3">
                                    <Link href={`/advisory/contracts/${c.id}`} className="block">
                                      <span dir="ltr" className="block text-right font-mono text-[12.5px] font-bold text-[#27406f]">
                                        {c.contract_number}
                                      </span>
                                      <span className="mt-0.5 block max-w-[240px] truncate text-[13px] text-[#1c2434]">{c.title}</span>
                                    </Link>
                                  </td>
                                  <td className="px-4 py-3 text-[13px] text-[#5b6677]">{c.counterparty || '—'}</td>
                                  <td className="px-4 py-3"><Badge tone={stage.tone}>{stage.label}</Badge></td>
                                  <td className="px-4 py-3">
                                    <span dir="ltr" className="block text-right text-[12.5px] tabular-nums text-[#5b6677]">
                                      {c.end_date ? fmtCalendar(c.end_date) : '—'}
                                    </span>
                                    {expiry.text && (
                                      <span className={cn('mt-0.5 inline-flex rounded-full px-2 py-0.5 text-[11px] font-bold', expiry.tone)}>
                                        {expiry.text}
                                      </span>
                                    )}
                                  </td>
                                </tr>
                              )
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </Deferred>
                </div>
              )}

              {tab === 'obligations' && (
                <div className="p-5">
                  <SectionHead
                    text="المواعيد النظامية القائمة على هذه الشركة، بالأقرب استحقاقاً."
                    action={
                      <Link
                        href={`/advisory/obligations?client_id=${company.id}`}
                        className={cn(BTN.ghost, 'px-3.5 py-2 text-[13px]')}
                      >
                        <CalendarClock className="size-4" />
                        كل الالتزامات
                      </Link>
                    }
                  />

                  <Deferred data="obligations" fallback={<TabSkeleton rows={3} />}>
                    {!obligations?.length ? (
                      <Empty
                        icon={<CalendarClock className="size-7" />}
                        title="لا التزامات مسجّلة"
                        description="سجّل مواعيد هذه الشركة النظامية ليتابعها النظام ويذكّر بها قبل موعدها."
                      />
                    ) : (
                      <ul className="space-y-2">
                        {obligations.map((o) => {
                          const due    = obligationDueRisk(o.due_date, o.status)
                          const status = obligationStatus(o.status)
                          return (
                            <li key={o.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-[#eef1f6] bg-[#fafbfd] p-3">
                              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#16233f]/[0.06] text-[#27406f]">
                                <CalendarClock className="size-4" />
                              </span>
                              <div className="min-w-0 flex-1">
                                <span className="block truncate text-[13.5px] font-semibold text-[#1c2434]">{o.title}</span>
                                <span className="mt-0.5 flex flex-wrap items-center gap-2 text-[12px] text-[#8a94a6]">
                                  <span dir="ltr" className="tabular-nums">{fmtCalendar(o.due_date)}</span>
                                  {due.text && <span className={cn('rounded-full px-2 py-0.5 font-bold', due.tone)}>{due.text}</span>}
                                  {o.responsible?.name && <span>{o.responsible.name}</span>}
                                </span>
                              </div>
                              <Badge tone={status.tone}>{status.label}</Badge>
                            </li>
                          )
                        })}
                      </ul>
                    )}
                  </Deferred>
                </div>
              )}
            </motion.div>
          </motion.div>
        </PageShell>
      </PageWrapper>

      <CompanyContactDialog
        open={contactDialog.open}
        companyId={company.id}
        contact={contactDialog.contact}
        isOnly={(contacts?.length ?? 0) <= 1}
        onClose={() => setContactDialog({ open: false, contact: null })}
      />
      <CompanyTeamDialog
        open={teamDialog.open}
        companyId={company.id}
        member={teamDialog.member}
        users={assignableUsers ?? []}
        existingUserIds={(team ?? []).map((m) => m.user_id)}
        onClose={() => setTeamDialog({ open: false, member: null })}
      />
      {confirmDialog}
    </AppLayout>
  )
}

/* ── Local primitives ──────────────────────────────────────────────────── */

function Registry({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="min-w-0">
      <div className="mb-1 text-[11.5px] font-semibold text-[#5b6677]">{label}</div>
      <CopyValue value={value} ariaLabel={label} />
    </div>
  )
}

function Figure({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div className={cn('rounded-xl p-3', tone)}>
      <div className="text-[11.5px] font-semibold opacity-80">{label}</div>
      <div dir="ltr" className="mt-0.5 text-right text-[20px] font-extrabold leading-tight tabular-nums">{value}</div>
    </div>
  )
}

function SectionHead({ text, action }: { text: string; action?: React.ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <p className="max-w-[560px] text-[13px] leading-relaxed text-[#5b6677]">{text}</p>
      {action}
    </div>
  )
}

function RowButton({ label, danger, onClick, children }: {
  label: string
  danger?: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={cn(
        'rounded-lg border px-2.5 py-1 text-[12px] font-semibold transition-colors',
        'focus-visible:outline-none focus-visible:ring-2',
        danger
          ? 'border-[#e3e8f0] bg-white text-[#d24a4a] hover:border-[#d24a4a]/35 hover:bg-[#fbe7e7] focus-visible:ring-[#d24a4a]/40'
          : 'border-[#e3e8f0] bg-white text-[#5b6677] hover:border-[#cfd6e2] hover:text-[#1e2f54] focus-visible:ring-[#1e2f54]/30',
      )}
    >
      {children}
    </button>
  )
}
