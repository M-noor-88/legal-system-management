import { Head, router } from '@inertiajs/react'
import { motion } from 'framer-motion'
import { Gavel, Landmark, CalendarDays, Clock, ChevronLeft } from 'lucide-react'
import PortalLayout from '@/Layouts/PortalLayout'
import {
  CARD, T, RISE, STACK, Badge, PortalPageHead, PortalEmpty, fmtDate,
} from '@/Components/portal/PortalKit'
import { cn } from '@/lib/utils'
import type { PortalHearing } from '@/types/portal'

type HearingRow = PortalHearing

interface Props {
  hearings: HearingRow[]
}

const HEARING_STATUS: Record<string, { label: string; tone: string }> = {
  scheduled: { label: 'قادمة', tone: T.info },
  completed: { label: 'منعقدة', tone: T.success },
  cancelled: { label: 'ملغاة', tone: T.neutral },
}

function HearingCard({ h }: { h: HearingRow }) {
  const d = h.scheduled_at ? new Date(h.scheduled_at) : null
  const hs = HEARING_STATUS[h.status] ?? { label: h.status_label, tone: T.neutral }
  return (
    <motion.button
      variants={RISE}
      onClick={() => h.legal_case && router.visit(`/portal/cases/${h.legal_case.id}`)}
      className={cn(CARD, 'group flex w-full items-center gap-4 p-4 text-right transition-all hover:-translate-y-0.5 hover:border-[#cfd6e2] hover:shadow-[0_8px_24px_rgba(22,35,63,0.10)]')}
    >
      {d && (
        <div className="flex w-16 shrink-0 flex-col items-center justify-center rounded-xl bg-gradient-to-br from-[#16233f] to-[#27406f] py-2.5 text-center text-white">
          <span className="text-[20px] font-extrabold leading-none">{d.toLocaleDateString('ar-SA', { day: 'numeric' })}</span>
          <span className="mt-0.5 text-[11px] text-white/70">{d.toLocaleDateString('ar-SA', { month: 'short' })}</span>
        </div>
      )}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[14.5px] font-bold text-[#1c2434]">{h.type_label ?? h.type}</span>
          <Badge tone={hs.tone}>{hs.label}</Badge>
          {h.result_label && <Badge tone={T.gold}>{h.result_label}</Badge>}
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-[#8a94a6]">
          {h.legal_case && <span dir="ltr" className="font-mono text-[#27406f]">{h.legal_case.case_number}</span>}
          {d && <span className="inline-flex items-center gap-1"><Clock className="size-3.5" />{d.toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' })}</span>}
          {h.court?.name && <span className="inline-flex items-center gap-1"><Landmark className="size-3.5" />{h.court.name}</span>}
        </div>
      </div>
      <ChevronLeft className="size-4 shrink-0 text-[#b8902a] opacity-0 transition-opacity group-hover:opacity-100" />
    </motion.button>
  )
}

export default function PortalHearingsIndex({ hearings }: Props) {
  const now = Date.now()
  const upcoming = hearings
    .filter((h) => h.status === 'scheduled' && h.scheduled_at && new Date(h.scheduled_at).getTime() >= now)
    .sort((a, b) => new Date(a.scheduled_at ?? 0).getTime() - new Date(b.scheduled_at ?? 0).getTime())
  const past = hearings
    .filter((h) => !(h.status === 'scheduled' && h.scheduled_at && new Date(h.scheduled_at).getTime() >= now))

  return (
    <PortalLayout title="الجلسات">
      <Head title="جلساتي" />

      <PortalPageHead
        icon={<Gavel className="size-6" />}
        title="جلساتي"
        subtitle="مواعيد جلسات قضاياك في المحاكم"
      />

      {hearings.length === 0 ? (
        <div className={CARD}>
          <PortalEmpty icon={<Gavel className="size-7" />} title="لا توجد جلسات" description="سيظهر هنا جدول جلسات قضاياك بمجرد جدولتها." />
        </div>
      ) : (
        <motion.div variants={STACK} initial="initial" animate="animate" className="space-y-6">
          {upcoming.length > 0 && (
            <section>
              <div className="mb-3 flex items-center gap-2 text-[13px] font-bold text-[#1e2f54]">
                <CalendarDays className="size-4 text-[#c9a227]" />
                جلسات قادمة
                <span className="rounded-full bg-[#f6edd2] px-2 py-0.5 text-[11px] font-bold text-[#b8902a]">{upcoming.length}</span>
              </div>
              <div className="space-y-3">
                {upcoming.map((h) => <HearingCard key={h.id} h={h} />)}
              </div>
            </section>
          )}

          {past.length > 0 && (
            <section>
              <div className="mb-3 flex items-center gap-2 text-[13px] font-bold text-[#5b6677]">
                <Clock className="size-4 text-[#8a94a6]" />
                جلسات سابقة
                <span className="rounded-full bg-[#eef1f6] px-2 py-0.5 text-[11px] font-bold text-[#5b6677]">{past.length}</span>
              </div>
              <div className="space-y-3 opacity-90">
                {past.map((h) => <HearingCard key={h.id} h={h} />)}
              </div>
            </section>
          )}
        </motion.div>
      )}
    </PortalLayout>
  )
}
