import { Head, Link, router } from '@inertiajs/react'
import { motion } from 'framer-motion'
import { FileCheck, ChevronLeft, Scale, AlertCircle } from 'lucide-react'
import PortalLayout from '@/Layouts/PortalLayout'
import { ViewToggle, useViewMode } from '@/Components/shared/ViewToggle'
import {
  CARD, T, RISE, STACK, Badge, PortalPageHead, PortalEmpty, Money, fmtDate,
} from '@/Components/portal/PortalKit'
import { CONTRACT_STATUS_LABELS } from '@/lib/contracts'
import { useLookup } from '@/lib/lookups'
import { cn } from '@/lib/utils'
import type { FeeContract, LegalCase } from '@/types/models'

type ContractRow = FeeContract & {
  /** Eager-loaded, so it arrives as `null` — not absent — on a general retainer. */
  case?: Pick<LegalCase, 'id' | 'case_number' | 'subject'> | null
  total_billable?: string | null
}

interface Props {
  contracts: ContractRow[]
}

const CONTRACT_TONE: Record<string, string> = {
  pending_approval: T.gold, active: T.success, rejected: T.danger, completed: T.info, cancelled: T.neutral,
}

export default function PortalContractsIndex({ contracts }: Props) {
  const contractType = useLookup('contract_type')
  const pendingCount = contracts.filter((c) => c.status === 'pending_approval').length
  // Its own key, not the requests one: a company usually holds a handful of fee
  // agreements and dozens of requests, so the right answer differs per screen.
  const [view, setView] = useViewMode('portal.contracts')

  return (
    <PortalLayout title="العقود">
      <Head title="عقودي" />

      <PortalPageHead
        icon={<FileCheck className="size-6" />}
        title="عقود الأتعاب"
        subtitle={`${contracts.length} عقد`}
        actions={contracts.length > 0 && (
          <ViewToggle value={view} onChange={setView} label="طريقة عرض العقود" />
        )}
      />

      {pendingCount > 0 && (
        <motion.div variants={RISE} initial="initial" animate="animate" className="mb-5 flex items-center gap-2.5 rounded-xl bg-[#fdf3da] px-[15px] py-[13px] text-[13.5px] text-[#d39400] ring-1 ring-inset ring-[#d39400]/15">
          <AlertCircle className="size-[18px] shrink-0" />
          <div>لديك <strong className="font-bold">{pendingCount}</strong> {pendingCount === 1 ? 'عقد' : 'عقود'} بانتظار مراجعتك وموافقتك.</div>
        </motion.div>
      )}

      {contracts.length === 0 ? (
        <div className={CARD}>
          <PortalEmpty icon={<FileCheck className="size-7" />} title="لا توجد عقود" description="سيظهر هنا كل عقد أتعاب يُرسل إليك للمراجعة والموافقة." />
        </div>
      ) : view === 'table' ? (
        /* `relative` on the scroller keeps the sr-only header — which is
           `position: absolute` — inside this box rather than extending the
           document's own horizontal scroll area. */
        <motion.div variants={RISE} initial="initial" animate="animate" className={cn(CARD, 'overflow-hidden')}>
          <div className="relative overflow-x-auto">
            <table className="w-full text-right">
              <thead>
                <tr className="border-b border-[#e3e8f0] bg-[#f7f9fc] text-[12px] text-[#8a94a6]">
                  <th scope="col" className="px-5 py-3 font-semibold">العقد</th>
                  <th scope="col" className="px-4 py-3 font-semibold">النوع</th>
                  <th scope="col" className="px-4 py-3 font-semibold">القيمة</th>
                  <th scope="col" className="px-4 py-3 font-semibold">القضية</th>
                  <th scope="col" className="px-4 py-3 font-semibold">الحالة</th>
                  <th scope="col" className="px-4 py-3 font-semibold">التاريخ</th>
                  <th scope="col" className="px-5 py-3 font-semibold"><span className="sr-only">فتح</span></th>
                </tr>
              </thead>
              <tbody>
                {contracts.map((c) => {
                  const isPending = c.status === 'pending_approval'
                  return (
                    <tr
                      key={c.id}
                      onClick={() => router.visit(`/portal/contracts/${c.id}`)}
                      className={cn(
                        'cursor-pointer border-b border-[#eef1f6] transition-colors last:border-0 hover:bg-[#f9fbfd]',
                        // The one row the reader is here for keeps its tint in
                        // the table too — the card view rings it in gold.
                        isPending && 'bg-[#fdf3da]/40',
                      )}
                    >
                      <td className="px-5 py-3.5">
                        <Link
                          href={`/portal/contracts/${c.id}`}
                          onClick={(e) => e.stopPropagation()}
                          dir="ltr"
                          className="block rounded text-right font-mono text-[12.5px] font-bold text-[#1e2f54] transition-colors hover:text-[#b8902a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9a227]/45"
                        >
                          {c.contract_number}
                        </Link>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-[13px] text-[#5b6677]">
                        {contractType.label(c.type)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-[13.5px] font-bold text-[#16233f]">
                        <Money value={c.total_billable ?? c.amount} />
                        <span className="ms-1 text-[11.5px] font-normal text-[#8a94a6]">ريال</span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-[12.5px] text-[#5b6677]">
                        {c.case ? (
                          <span className="inline-flex items-center gap-1.5">
                            <Scale className="size-3.5 text-[#8a94a6]" />
                            <span dir="ltr" className="font-mono">{c.case.case_number}</span>
                          </span>
                        ) : '—'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <Badge tone={CONTRACT_TONE[c.status] ?? T.neutral}>
                          {CONTRACT_STATUS_LABELS[c.status] ?? c.status}
                        </Badge>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-[12.5px] text-[#8a94a6]">
                        {fmtDate(c.created_at)}
                      </td>
                      <td className="px-5 py-3.5">
                        <ChevronLeft className="size-4 text-[#cfd7e3]" />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </motion.div>
      ) : (
        <motion.div variants={STACK} initial="initial" animate="animate" className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {contracts.map((c) => {
            const isPending = c.status === 'pending_approval'
            return (
              <motion.button
                key={c.id}
                variants={RISE}
                onClick={() => router.visit(`/portal/contracts/${c.id}`)}
                className={cn(
                  CARD, 'group flex flex-col gap-4 p-5 text-right transition-all hover:-translate-y-0.5 hover:border-[#cfd6e2] hover:shadow-[0_8px_24px_rgba(22,35,63,0.10)]',
                  isPending && 'ring-1 ring-[#c9a227]/30',
                )}
              >
                <div className="flex items-center justify-between gap-3">
                  <span dir="ltr" className="font-mono text-sm font-bold text-[#1e2f54]">{c.contract_number}</span>
                  <Badge tone={CONTRACT_TONE[c.status] ?? T.neutral}>{CONTRACT_STATUS_LABELS[c.status] ?? c.status}</Badge>
                </div>

                <div className="flex-1">
                  <div className="text-[12.5px] text-[#8a94a6]">{contractType.label(c.type)}</div>
                  <div className="mt-1 text-[22px] font-extrabold text-[#16233f]">
                    <Money value={c.total_billable ?? c.amount} /> <span className="text-[12px] font-normal text-[#8a94a6]">ريال</span>
                  </div>
                  {c.case && (
                    <p className="mt-2 inline-flex items-center gap-1.5 text-[12.5px] text-[#5b6677]">
                      <Scale className="size-3.5 text-[#8a94a6]" />
                      القضية <span dir="ltr" className="font-mono">{c.case.case_number}</span>
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between border-t border-[#eef1f6] pt-3 text-[12px] text-[#8a94a6]">
                  <span>{fmtDate(c.created_at)}</span>
                  <span className="inline-flex items-center gap-1 font-semibold text-[#27406f] transition-colors group-hover:text-[#b8902a]">
                    {isPending ? 'مراجعة وموافقة' : 'عرض التفاصيل'}
                    <ChevronLeft className="size-3.5" />
                  </span>
                </div>
              </motion.button>
            )
          })}
        </motion.div>
      )}
    </PortalLayout>
  )
}
