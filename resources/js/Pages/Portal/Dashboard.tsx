import { Head, Link, router } from '@inertiajs/react'
import { motion } from 'framer-motion'
import {
  Scale, FileCheck, Receipt, Wallet, CalendarClock, ChevronLeft, Landmark, ArrowLeft, Gavel, Briefcase,
  FileSignature,
} from 'lucide-react'
import PortalLayout from '@/Layouts/PortalLayout'
import {
  CARD, T, BTN, RISE, STACK, Badge, CardHead, Money, fmtDate, StatCard, Hero,
} from '@/Components/portal/PortalKit'
import { useFeatures } from '@/lib/features'
import { INVOICE_STATUS_LABELS } from '@/lib/invoices'
import { cn } from '@/lib/utils'
import type { PortalHearing, PortalInvoiceRow, PortalPendingContract } from '@/types/portal'

type ContractRow = PortalPendingContract
type InvoiceRow  = PortalInvoiceRow
type NextHearing = PortalHearing

interface RequestRow {
  id: string
  request_number: string
  subject: string
  type: string
  updated_at: string | null
}

interface Props {
  client: { id: string; name: string }
  stats: {
    activeCases: number
    totalCases: number
    pendingContracts: number
    unpaidInvoices: number
    outstanding: number
    /** The three below belong to the advisory module and are ABSENT — not zero
     *  — where the office did not buy it. Zero would be a claim ("you have no
     *  obligations due"); absence is the truth ("this office does not track
     *  them here"). Their tiles are dropped with the same flag. */
    pendingRequests?: number
    /** S6 — awareness figures, not work queues: nothing here is actionable
     *  from the portal, so each is a link to the right screen. */
    obligationsDue?: number
    contractsExpiring?: number
  }
  nextHearing: NextHearing | null
  pendingContracts: ContractRow[]
  pendingRequests: RequestRow[]
  recentInvoices: InvoiceRow[]
}

const INVOICE_TONE: Record<string, string> = {
  draft: T.neutral, sent: T.info, partially_paid: T.warning, paid: T.success, overdue: T.danger,
}

export default function PortalDashboard({
  client, stats, nextHearing, pendingContracts, pendingRequests, recentInvoices,
}: Props) {
  const sched = nextHearing?.scheduled_at ? new Date(nextHearing.scheduled_at) : null
  const advisory = useFeatures().enabled('advisory')

  return (
    <PortalLayout title="الرئيسية">
      <Head title="بوابة العميل" />

      <motion.div variants={STACK} initial="initial" animate="animate" className="space-y-5">
        {/* Greeting hero */}
        <motion.div variants={RISE}>
          <Hero
            icon={<Scale className="size-8" />}
            title={<>أهلاً، {client.name}</>}
            badges={
              <span className="text-[13.5px] text-white/70">
                هذه بوابتك الخاصة لمتابعة قضاياك وعقودك وفواتيرك في مكان واحد.
              </span>
            }
          />
        </motion.div>

        {/* Stat tiles */}
        <motion.div variants={RISE} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard icon={<Scale className="size-6" />} tone={T.info} label="القضايا النشطة"
            value={stats.activeCases} hint={`${stats.totalCases} قضية إجمالاً`} />
          {advisory && (
            <StatCard icon={<Briefcase className="size-6" />} tone={stats.pendingRequests ? T.gold : T.neutral}
              label="طلبات بانتظار اعتمادك" value={stats.pendingRequests ?? 0} hint={stats.pendingRequests ? 'تحتاج إجراءً منك' : 'لا يوجد'} />
          )}
          <StatCard icon={<FileCheck className="size-6" />} tone={stats.pendingContracts ? T.gold : T.neutral}
            label="عقود بانتظار موافقتك" value={stats.pendingContracts} hint={stats.pendingContracts ? 'تحتاج إجراءً منك' : 'لا يوجد'} />
          <StatCard icon={<Receipt className="size-6" />} tone={stats.unpaidInvoices ? T.warning : T.success}
            label="فواتير غير مسددة" value={stats.unpaidInvoices} hint={stats.unpaidInvoices ? 'بانتظار السداد' : 'كل الفواتير مسددة'} />
          <StatCard icon={<Wallet className="size-6" />} tone={stats.outstanding > 0 ? T.danger : T.success}
            label="إجمالي المتبقّي" value={<Money value={stats.outstanding} />} hint="ريال سعودي" />
          {advisory && (
            <>
              <Link href="/portal/obligations" className="rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1e2f54]/25">
                <StatCard icon={<CalendarClock className="size-6" />} tone={stats.obligationsDue ? T.warning : T.neutral}
                  label="التزامات خلال 30 يوماً" value={stats.obligationsDue ?? 0}
                  hint={stats.obligationsDue ? 'مواعيد يتابعها المكتب' : 'لا مواعيد قريبة'} />
              </Link>
              <Link href="/portal/company-contracts" className="rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1e2f54]/25">
                <StatCard icon={<FileSignature className="size-6" />} tone={stats.contractsExpiring ? T.warning : T.neutral}
                  label="عقود تنتهي قريباً" value={stats.contractsExpiring ?? 0}
                  hint={stats.contractsExpiring ? 'خلال 30 يوماً' : 'لا عقود تنتهي قريباً'} />
              </Link>
            </>
          )}
        </motion.div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {/* Left column */}
          <motion.div variants={RISE} className="space-y-5 lg:col-span-2">
            {/* Requests waiting on the company — first, because it is the only
                thing on this page where the office is blocked on them. */}
            {pendingRequests.length > 0 && (
              <div className={cn(CARD, 'overflow-hidden')}>
                <CardHead icon={<Briefcase className="size-[18px]" />} title="طلبات بانتظار اعتمادك" iconClass="bg-[#f6edd2] text-[#b8902a]" />
                <div className="divide-y divide-[#eef1f6]">
                  {pendingRequests.map((r) => (
                    <button
                      key={r.id}
                      onClick={() => router.visit(`/portal/requests/${r.id}`)}
                      className="flex w-full items-center justify-between gap-3 px-5 py-3.5 text-right transition-colors hover:bg-[#fafbfd]"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-[13.5px] font-bold text-[#1c2434]">{r.subject}</div>
                        <div dir="ltr" className="mt-0.5 text-right font-mono text-[11.5px] text-[#8a94a6]">
                          {r.request_number}
                        </div>
                      </div>
                      <ChevronLeft className="size-4 shrink-0 text-[#cfd7e3]" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Pending contracts call-to-action */}
            {pendingContracts.length > 0 && (
              <div className={cn(CARD, 'overflow-hidden')}>
                <CardHead icon={<FileCheck className="size-[18px]" />} title="عقود بانتظار موافقتك" iconClass="bg-[#f6edd2] text-[#b8902a]" />
                <div className="divide-y divide-[#eef1f6]">
                  {pendingContracts.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => router.visit(`/portal/contracts/${c.id}`)}
                      className="flex w-full items-center justify-between gap-3 px-5 py-3.5 text-right transition-colors hover:bg-[#fafbfd]"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span dir="ltr" className="font-mono text-sm font-bold text-[#1e2f54]">{c.contract_number}</span>
                          <Badge tone={T.gold}>بانتظار موافقتك</Badge>
                        </div>
                        <p className="mt-0.5 text-xs text-[#8a94a6]">
                          {c.case ? `القضية ${c.case.case_number}` : 'عقد أتعاب'}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-sm font-bold text-[#16233f]"><Money value={c.total_billable ?? c.amount} /> ريال</span>
                        <ChevronLeft className="size-4 text-[#b8902a]" />
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Next hearing */}
            <div className={cn(CARD, 'overflow-hidden')}>
              <CardHead icon={<Gavel className="size-[18px]" />} title="الجلسة القادمة" />
              <div className="p-5">
                {nextHearing && sched ? (
                  <div className="flex flex-wrap items-center gap-4">
                    <div className="flex flex-col items-center justify-center rounded-2xl bg-gradient-to-br from-[#16233f] to-[#27406f] px-5 py-3 text-center text-white">
                      <span className="text-[11px] font-semibold text-[#dbb84e]">{sched.toLocaleDateString('ar-SA', { weekday: 'long' })}</span>
                      <span dir="ltr" className="text-[26px] font-extrabold leading-tight">{sched.toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' })}</span>
                      <span className="text-[11px] text-white/60">{fmtDate(nextHearing.scheduled_at)}</span>
                    </div>
                    <div className="min-w-[180px] flex-1">
                      <div className="text-[15px] font-bold text-[#1c2434]">
                        {nextHearing.legal_case ? `القضية ${nextHearing.legal_case.case_number}` : 'جلسة'}
                      </div>
                      {nextHearing.legal_case?.subject && <p className="mt-0.5 text-[13px] text-[#5b6677]">{nextHearing.legal_case.subject}</p>}
                      {nextHearing.court?.name && (
                        <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-[#8a94a6]">
                          <Landmark className="size-3.5" />
                          {nextHearing.court.name}
                        </p>
                      )}
                    </div>
                    <Link href="/portal/hearings" className={cn(BTN.ghost, 'px-3.5 py-2 text-[13px]')}>
                      كل الجلسات
                      <ArrowLeft className="size-3.5" />
                    </Link>
                  </div>
                ) : (
                  <div className="flex items-center gap-3 py-2 text-[#8a94a6]">
                    <CalendarClock className="size-5" />
                    <span className="text-sm">لا توجد جلسات قادمة مجدولة حالياً.</span>
                  </div>
                )}
              </div>
            </div>
          </motion.div>

          {/* Recent invoices */}
          <motion.div variants={RISE} className={cn(CARD, 'self-start overflow-hidden')}>
            <CardHead
              icon={<Receipt className="size-[18px]" />}
              title="أحدث الفواتير"
              action={
                <Link href="/portal/invoices" className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#27406f] transition-colors hover:text-[#b8902a]">
                  عرض الكل
                  <ChevronLeft className="size-3.5" />
                </Link>
              }
            />
            {recentInvoices.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-[#8a94a6]">لا توجد فواتير بعد</p>
            ) : (
              <div className="divide-y divide-[#eef1f6]">
                {recentInvoices.map((inv) => (
                  <button
                    key={inv.id}
                    onClick={() => router.visit(`/portal/invoices/${inv.id}`)}
                    className="flex w-full items-center justify-between gap-3 px-5 py-3.5 text-right transition-colors hover:bg-[#fafbfd]"
                  >
                    <div className="min-w-0">
                      <div dir="ltr" className="text-right font-mono text-[13px] font-bold text-[#1e2f54]">{inv.invoice_number}</div>
                      <div className="mt-1">
                        <Badge tone={INVOICE_TONE[inv.status] ?? T.neutral}>{INVOICE_STATUS_LABELS[inv.status] ?? inv.status}</Badge>
                      </div>
                    </div>
                    <span className="text-sm font-bold text-[#16233f]"><Money value={inv.total} /> ريال</span>
                  </button>
                ))}
              </div>
            )}
          </motion.div>
        </div>
      </motion.div>
    </PortalLayout>
  )
}
