import { Head, router } from '@inertiajs/react'
import { motion } from 'framer-motion'
import { Scale, Gavel, FileText, User as UserIcon, Landmark, ChevronLeft } from 'lucide-react'
import PortalLayout from '@/Layouts/PortalLayout'
import {
  CARD, T, RISE, STACK, Badge, PortalPageHead, PortalEmpty, fmtDate,
} from '@/Components/portal/PortalKit'
import { cn } from '@/lib/utils'
import type { PortalCaseRow } from '@/types/portal'

interface Props {
  cases: PortalCaseRow[]
}

const CASE_STATUS: Record<string, { label: string; tone: string }> = {
  new:       { label: 'جديدة',  tone: T.info },
  active:    { label: 'نشطة',   tone: T.success },
  suspended: { label: 'معلّقة', tone: T.warning },
  completed: { label: 'مكتملة', tone: T.gold },
  closed:    { label: 'مغلقة',  tone: T.neutral },
}

export default function PortalCasesIndex({ cases }: Props) {
  return (
    <PortalLayout title="القضايا">
      <Head title="قضاياي" />

      <PortalPageHead
        icon={<Scale className="size-6" />}
        title="قضاياي"
        subtitle={`${cases.length} قضية مسجّلة باسمك`}
      />

      {cases.length === 0 ? (
        <div className={CARD}>
          <PortalEmpty icon={<Scale className="size-7" />} title="لا توجد قضايا" description="لم تُسجَّل لك أي قضية بعد. سيظهر هنا كل ما يخص قضاياك." />
        </div>
      ) : (
        <motion.div variants={STACK} initial="initial" animate="animate" className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {cases.map((c) => {
            const status = CASE_STATUS[c.status] ?? { label: c.status_label, tone: T.neutral }
            return (
              <motion.button
                key={c.id}
                variants={RISE}
                onClick={() => router.visit(`/portal/cases/${c.id}`)}
                className={cn(CARD, 'group flex flex-col gap-4 p-5 text-right transition-all hover:-translate-y-0.5 hover:border-[#cfd6e2] hover:shadow-[0_8px_24px_rgba(22,35,63,0.10)]')}
              >
                <div className="flex items-center justify-between gap-3">
                  <span dir="ltr" className="inline-flex items-center rounded-md border border-[#e3e8f0] bg-[#fafbfd] px-2 py-0.5 font-mono text-xs font-bold text-[#1e2f54]">
                    {c.case_number}
                  </span>
                  <Badge tone={status.tone}>{status.label}</Badge>
                </div>

                <div className="min-h-[44px] flex-1">
                  <h3 className="line-clamp-2 text-[15px] font-bold leading-snug text-[#1c2434]">{c.subject}</h3>
                  <p className="mt-1 text-[11.5px] text-[#8a94a6]">رُفعت في {fmtDate(c.filed_at)}</p>
                </div>

                <div className="space-y-1.5 border-t border-[#eef1f6] pt-3 text-[12.5px] text-[#5b6677]">
                  <div className="flex items-center gap-2">
                    <UserIcon className="size-3.5 text-[#8a94a6]" />
                    {c.lawyer_name ?? '—'}
                  </div>
                  {c.court?.name && (
                    <div className="flex items-center gap-2">
                      <Landmark className="size-3.5 text-[#8a94a6]" />
                      {c.court.name}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between border-t border-[#eef1f6] pt-3">
                  <div className="flex items-center gap-3 text-[12px] text-[#5b6677]">
                    <span className="inline-flex items-center gap-1.5">
                      <Gavel className="size-3.5 text-[#8a94a6]" />
                      {c.hearings_count ?? 0} جلسة
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <FileText className="size-3.5 text-[#8a94a6]" />
                      {c.shared_documents_count ?? 0} مستند
                    </span>
                  </div>
                  <ChevronLeft className="size-4 text-[#b8902a] opacity-0 transition-opacity group-hover:opacity-100" />
                </div>
              </motion.button>
            )
          })}
        </motion.div>
      )}
    </PortalLayout>
  )
}
