import { Head, router } from '@inertiajs/react'
import { motion } from 'framer-motion'
import { Receipt, ChevronLeft, Wallet } from 'lucide-react'
import PortalLayout from '@/Layouts/PortalLayout'
import {
  CARD, T, RISE, STACK, Badge, PortalPageHead, PortalEmpty, Money, fmtDate,
} from '@/Components/portal/PortalKit'
import { INVOICE_STATUS_LABELS } from '@/lib/invoices'
import { cn } from '@/lib/utils'
import { Pager } from '@/Components/ui/DataTable'
import type { PaginatedData } from '@/types/models'
import type { PortalInvoiceRow } from '@/types/portal'

interface Props {
  /** Twenty per page, newest first. */
  invoices: Omit<PaginatedData<PortalInvoiceRow>, 'from' | 'to'> & { from: number | null; to: number | null }
  /** What is still owed across ALL invoices — not just the page on screen. */
  outstanding: number
}

const INVOICE_TONE: Record<string, string> = {
  draft: T.neutral, sent: T.info, partially_paid: T.warning, paid: T.success, overdue: T.danger,
}

export default function PortalInvoicesIndex({ invoices: page, outstanding }: Props) {
  const invoices = page.data

  return (
    <PortalLayout title="الفواتير">
      <Head title="فواتيري" />

      <PortalPageHead
        icon={<Receipt className="size-6" />}
        title="فواتيري"
        subtitle={`${page.total} فاتورة`}
        actions={
          outstanding > 0 ? (
            <div className="flex items-center gap-2.5 rounded-xl border border-[#fbe7e7] bg-[#fdf3f3] px-4 py-2.5">
              <Wallet className="size-4 text-[#d24a4a]" />
              <span className="text-[13px] text-[#8a94a6]">إجمالي المتبقّي:</span>
              <span className="text-[15px] font-extrabold text-[#d24a4a]"><Money value={outstanding} /> ريال</span>
            </div>
          ) : undefined
        }
      />

      {invoices.length === 0 ? (
        <div className={CARD}>
          <PortalEmpty icon={<Receipt className="size-7" />} title="لا توجد فواتير" description="سيظهر هنا كل ما يصدر لك من فواتير ضريبية." />
        </div>
      ) : (
        <motion.div variants={STACK} initial="initial" animate="animate" className={cn(CARD, 'overflow-hidden')}>
          {/* header row (md+) */}
          <div className="hidden border-b border-[#e3e8f0] bg-[#fafbfd] px-5 py-3 text-[12px] font-semibold uppercase text-[#8a94a6] md:grid md:grid-cols-[1.4fr_1fr_1fr_1fr_auto] md:gap-4">
            <span>رقم الفاتورة</span>
            <span>تاريخ الاستحقاق</span>
            <span>الإجمالي</span>
            <span>المتبقّي</span>
            <span className="text-left">الحالة</span>
          </div>

          <div className="divide-y divide-[#eef1f6]">
            {invoices.map((inv) => {
              const total = parseFloat(inv.total)
              const paid = parseFloat(inv.paid_total ?? '0')
              const remaining = Math.max(0, Math.round((total - paid) * 100) / 100)
              return (
                <motion.button
                  key={inv.id}
                  variants={RISE}
                  onClick={() => router.visit(`/portal/invoices/${inv.id}`)}
                  className="grid w-full grid-cols-2 items-center gap-x-4 gap-y-2 px-5 py-4 text-right transition-colors hover:bg-[#fafbfd] md:grid-cols-[1.4fr_1fr_1fr_1fr_auto]"
                >
                  <div className="flex items-center gap-2">
                    <span dir="ltr" className="font-mono text-[13.5px] font-bold text-[#1e2f54]">{inv.invoice_number}</span>
                  </div>
                  <div className="text-[13px] text-[#5b6677]">
                    <span className="text-[#8a94a6] md:hidden">الاستحقاق: </span>{fmtDate(inv.due_at)}
                  </div>
                  <div className="text-[14px] font-bold text-[#16233f]"><Money value={total} /> <span className="text-[11px] font-normal text-[#8a94a6]">ريال</span></div>
                  <div className={cn('text-[14px] font-bold', remaining > 0 ? 'text-[#d24a4a]' : 'text-[#1f9d6b]')}>
                    {remaining > 0 ? <><Money value={remaining} /> <span className="text-[11px] font-normal text-[#8a94a6]">ريال</span></> : 'مسددة'}
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <Badge tone={INVOICE_TONE[inv.status] ?? T.neutral}>{INVOICE_STATUS_LABELS[inv.status] ?? inv.status}</Badge>
                    <ChevronLeft className="hidden size-4 text-[#b8902a] md:block" />
                  </div>
                </motion.button>
              )
            })}
          </div>
          {page.last_page > 1 && <Pager page={page} unitLabel="فاتورة" />}
        </motion.div>
      )}
    </PortalLayout>
  )
}
