import { Head, Link } from '@inertiajs/react'
import { motion } from 'framer-motion'
import {
  Scale, Gavel, FileText, Landmark, User as UserIcon, Download, ArrowRight, CalendarDays,
} from 'lucide-react'
import PortalLayout from '@/Layouts/PortalLayout'
import {
  CARD, T, RISE, STACK, Badge, CardHead, KV, Hero, fmtDate, fmtDateTime,
} from '@/Components/portal/PortalKit'
import { cn } from '@/lib/utils'
import type { PortalCaseDetail } from '@/types/portal'

interface Props {
  case: PortalCaseDetail
}

const CASE_STATUS: Record<string, { label: string; tone: string }> = {
  new:       { label: 'جديدة',  tone: T.info },
  active:    { label: 'نشطة',   tone: T.success },
  suspended: { label: 'معلّقة', tone: T.warning },
  completed: { label: 'مكتملة', tone: T.gold },
  closed:    { label: 'مغلقة',  tone: T.neutral },
}

const HEARING_STATUS: Record<string, { label: string; tone: string }> = {
  scheduled: { label: 'قادمة', tone: T.info },
  completed: { label: 'مكتملة', tone: T.success },
  cancelled: { label: 'ملغاة', tone: T.neutral },
}

function fileSize(bytes?: number | null): string {
  if (!bytes) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export default function PortalCaseShow({ case: legalCase }: Props) {
  const status = CASE_STATUS[legalCase.status] ?? { label: legalCase.status_label, tone: T.neutral }
  const hearings = legalCase.hearings ?? []
  const documents = legalCase.documents ?? []

  return (
    <PortalLayout title="تفاصيل القضية">
      <Head title={`القضية ${legalCase.case_number}`} />

      <Link href="/portal/cases" className="mb-4 inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#5b6677] transition-colors hover:text-[#b8902a]">
        <ArrowRight className="size-4" />
        عودة إلى القضايا
      </Link>

      <motion.div variants={STACK} initial="initial" animate="animate" className="space-y-5">
        {/* Hero */}
        <motion.div variants={RISE}>
          <Hero
            icon={<Scale className="size-8" />}
            title={<>القضية <span dir="ltr" className="font-mono text-[#dbb84e]">{legalCase.case_number}</span></>}
            badges={<>
              <Badge tone={status.tone}>{status.label}</Badge>
              {legalCase.subject && <span className="text-[13.5px] text-white/75">{legalCase.subject}</span>}
            </>}
          />
        </motion.div>

        {/* Case data */}
        <motion.div variants={RISE} className={CARD}>
          <CardHead icon={<Scale className="size-[18px]" />} title="بيانات القضية" />
          <div className="p-5">
            <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-x-6 gap-y-5">
              <KV label="الموضوع">{legalCase.subject}</KV>
              {legalCase.type_label && <KV label="نوع القضية">{legalCase.type_label}</KV>}
              <KV label="المحامي المسؤول">{legalCase.lawyer_name ?? '—'}</KV>
              <KV label="المحكمة">{legalCase.court?.name ?? '—'}</KV>
              <KV label="الدائرة">{legalCase.court_division ? `دائرة ${legalCase.court_division}` : '—'}</KV>
              <KV label="تاريخ القيد">{fmtDate(legalCase.filed_at)}</KV>
              <KV label="الحالة"><Badge tone={status.tone}>{status.label}</Badge></KV>
              {legalCase.closed_at && <KV label="تاريخ الإغلاق">{fmtDate(legalCase.closed_at)}</KV>}
              {legalCase.outcome_label && <KV label="نتيجة القضية">{legalCase.outcome_label}</KV>}
              {legalCase.najiz_case_number && (
                <KV label="رقم ناجز"><span dir="ltr">{legalCase.najiz_case_number}</span></KV>
              )}
            </div>
          </div>
        </motion.div>

        {/* Hearings */}
        <motion.div variants={RISE} className={CARD}>
          <CardHead icon={<Gavel className="size-[18px]" />} title="الجلسات" iconClass="bg-[#f6edd2] text-[#b8902a]"
            action={<span className="text-[12.5px] text-[#8a94a6]">{hearings.length} جلسة</span>} />
          <div className="p-5">
            {hearings.length === 0 ? (
              <p className="py-4 text-center text-sm text-[#8a94a6]">لا توجد جلسات مجدولة على هذه القضية</p>
            ) : (
              <div className="space-y-2.5">
                {hearings.map((h) => {
                  const hs = HEARING_STATUS[h.status] ?? { label: h.status_label, tone: T.neutral }
                  return (
                    <div key={h.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#eef1f6] bg-[#fafbfd] p-3.5">
                      <div className="flex items-center gap-3">
                        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white text-[#27406f] ring-1 ring-inset ring-[#e3e8f0]">
                          <CalendarDays className="size-[18px]" />
                        </span>
                        <div>
                          <div className="text-[14px] font-bold text-[#1c2434]">{fmtDateTime(h.scheduled_at)}</div>
                          <div className="mt-0.5 flex items-center gap-2 text-[12px] text-[#8a94a6]">
                            <span>{h.type_label ?? h.type}</span>
                            {h.court?.name && <><span>·</span><Landmark className="size-3" />{h.court.name}</>}
                            {h.court_division && <><span>·</span><span>دائرة {h.court_division}</span></>}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {h.result_label && <Badge tone={T.gold}>{h.result_label}</Badge>}
                        <Badge tone={hs.tone}>{hs.label}</Badge>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </motion.div>

        {/* Shared documents */}
        <motion.div variants={RISE} className={CARD}>
          <CardHead icon={<FileText className="size-[18px]" />} title="المستندات المشتركة"
            action={<span className="text-[12.5px] text-[#8a94a6]">{documents.length} مستند</span>} />
          <div className="p-5">
            {documents.length === 0 ? (
              <p className="py-4 text-center text-sm text-[#8a94a6]">لا توجد مستندات مشتركة على هذه القضية</p>
            ) : (
              <div className="space-y-2">
                {documents.map((doc) => (
                  <a
                    key={doc.id}
                    href={`/portal/documents/${doc.id}/download`}
                    className="group flex items-center justify-between gap-3 rounded-xl border border-[#eef1f6] bg-[#fafbfd] p-3.5 transition-colors hover:border-[#cfd6e2] hover:bg-white"
                  >
                    <div className="flex items-center gap-3">
                      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white text-[#27406f] ring-1 ring-inset ring-[#e3e8f0]">
                        <FileText className="size-[18px]" />
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-[14px] font-semibold text-[#1c2434]">{doc.name}</div>
                        <div className="mt-0.5 flex items-center gap-2 text-[12px] text-[#8a94a6]">
                          <span className="uppercase">{doc.file_type}</span>
                          {doc.file_size ? <><span>·</span>{fileSize(doc.file_size)}</> : null}
                          {doc.is_client_upload && <Badge tone={T.info}>رفعته أنت</Badge>}
                        </div>
                      </div>
                    </div>
                    <span className="grid size-9 place-items-center rounded-lg text-[#8a94a6] transition-colors group-hover:bg-[#16233f]/[0.06] group-hover:text-[#27406f]">
                      <Download className="size-[18px]" />
                    </span>
                  </a>
                ))}
              </div>
            )}
          </div>
        </motion.div>
      </motion.div>
    </PortalLayout>
  )
}
