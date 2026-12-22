import { Head } from '@inertiajs/react'
import { motion } from 'framer-motion'
import { Download, FileCheck, AlarmClock, RefreshCw } from 'lucide-react'
import PortalLayout from '@/Layouts/PortalLayout'
import { CARD, RISE, STACK, T, Badge, PortalPageHead, PortalEmpty } from '@/Components/portal/PortalKit'
import { Pager } from '@/Components/ui/DataTable'
import { contractStage, contractExpiryRisk, fileSize } from '@/lib/advisory'
import { fmtCalendar } from '@/lib/dates'
import { useLookup } from '@/lib/lookups'
import { cn } from '@/lib/utils'
import type { PortalCompanyContract } from '@/types/models'

interface Props {
  contracts: {
    data: PortalCompanyContract[]
    current_page: number; last_page: number; per_page: number; total: number
    from: number | null; to: number | null
    prev_page_url: string | null; next_page_url: string | null
  }
}

/**
 * The company's own contracts, as the company reads them.
 *
 * Read only, and archived contracts are withheld: «مؤرشف» is an internal filing
 * decision that says nothing the company can act on, and showing it only invites
 * "why did you archive our contract?".
 *
 * Ordered by the nearest end date, because "what runs out first" is the only
 * ordering anyone wants from a list of contracts.
 */
export default function PortalCompanyContractsIndex({ contracts }: Props) {
  const type = useLookup('advisory_contract_type')

  return (
    <PortalLayout title="عقود الشركة">
      <Head title="عقود الشركة" />

      <PortalPageHead
        icon={<FileCheck className="size-6" />}
        title="عقود الشركة"
        subtitle={`${contracts.total} عقد لدى المكتب — مواعيدها ونسخها المعتمدة`}
      />

      {contracts.data.length === 0 ? (
        <div className={CARD}>
          <PortalEmpty
            icon={<FileCheck className="size-7" />}
            title="لا عقود مسجّلة"
            description="سيظهر هنا كل عقد يسجّله المكتب لكم، بمواعيد انتهائه وتجديده ونسخته المعتمدة."
          />
        </div>
      ) : (
        <>
          <motion.div
            variants={STACK}
            initial="initial"
            animate="animate"
            className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3"
          >
            {contracts.data.map((c) => {
              const stage  = contractStage(c.stage)
              const expiry = contractExpiryRisk(c.end_date, c.stage)

              return (
                <motion.article
                  key={c.id}
                  variants={RISE}
                  className={cn(CARD, 'flex flex-col gap-4 p-5', expiry.risk === 'overdue' && 'ring-1 ring-[#d24a4a]/25')}
                >
                  <div className="flex items-center justify-between gap-3">
                    <span dir="ltr" className="font-mono text-sm font-bold text-[#1e2f54]">{c.contract_number}</span>
                    <Badge tone={stage.tone}>{stage.label}</Badge>
                  </div>

                  <div className="flex-1">
                    <div className="text-[12.5px] text-[#8a94a6]">
                      {c.type ? type.label(c.type) : 'غير مصنّف'}
                    </div>
                    <h2 className="mt-1 text-[15px] font-bold leading-snug text-[#16233f]">{c.title}</h2>
                    {c.counterparty && (
                      <p className="mt-1 text-[12.5px] text-[#5b6677]">الطرف الآخر: {c.counterparty}</p>
                    )}

                    <dl className="mt-3 space-y-1 text-[12.5px] text-[#5b6677]">
                      {c.start_date && (
                        <div className="flex justify-between gap-2">
                          <dt>البداية</dt>
                          <dd dir="ltr" className="tabular-nums">{fmtCalendar(c.start_date)}</dd>
                        </div>
                      )}
                      {c.end_date && (
                        <div className="flex justify-between gap-2">
                          <dt>الانتهاء</dt>
                          <dd dir="ltr" className="tabular-nums">{fmtCalendar(c.end_date)}</dd>
                        </div>
                      )}
                      {c.renewal_date && (
                        <div className="flex justify-between gap-2">
                          <dt className="inline-flex items-center gap-1">
                            <RefreshCw className="size-3 text-[#8a94a6]" />
                            التجديد
                          </dt>
                          <dd dir="ltr" className="tabular-nums">{fmtCalendar(c.renewal_date)}</dd>
                        </div>
                      )}
                    </dl>

                    {expiry.text && (
                      <p className={cn('mt-3 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-bold', expiry.tone)}>
                        <AlarmClock className="size-3.5" />
                        {expiry.text}
                      </p>
                    )}
                  </div>

                  <div className="border-t border-[#eef1f6] pt-3">
                    {c.file ? (
                      <a
                        href={c.file.download_url}
                        className="inline-flex items-center gap-1.5 text-[12.5px] font-bold text-[#27406f] transition-colors hover:text-[#b8902a]"
                      >
                        <Download className="size-3.5" />
                        تنزيل نسخة العقد
                        <span dir="ltr" className="font-normal text-[#8a94a6]">({fileSize(c.file.size)})</span>
                      </a>
                    ) : (
                      <span className="text-[12px] text-[#8a94a6]">لم تُرفع نسخة بعد.</span>
                    )}
                  </div>
                </motion.article>
              )
            })}
          </motion.div>

          <div className={cn(CARD, 'mt-4')}>
            <Pager page={contracts} unitLabel="عقد" />
          </div>
        </>
      )}
    </PortalLayout>
  )
}
