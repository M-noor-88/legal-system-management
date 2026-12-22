import { Head, router } from '@inertiajs/react'
import { motion } from 'framer-motion'
import {
  Wallet, Receipt as ReceiptIcon, User as UserIcon, Calendar, Hash, ScrollText, ChevronLeft, CreditCard,
} from 'lucide-react'
import AppLayout from '@/Layouts/AppLayout'
import { PageWrapper } from '@/Components/shared/PageWrapper'
import { Breadcrumb } from '@/Components/shared/Breadcrumb'
import {
  CARD, T, STACK, RISE, PageShell, PageHead, Hero, HeroAmount, Badge, CardHead, KV, FieldCard,
} from '@/Components/shared/DetailKit'
import { useLookup } from '@/lib/lookups'
import type { Receipt, Invoice, Client, User } from '@/types/models'
import type { PageProps } from '@/types/inertia'

interface Props extends PageProps {
  receipt: Receipt & {
    invoice?:  Pick<Invoice, 'id' | 'invoice_number' | 'total'>
    client?:   Pick<Client, 'id' | 'name'>
    recorder?: Pick<User, 'id' | 'name'>
  }
}

export default function ReceiptShow({ receipt }: Props) {
  const paymentMethods = useLookup('payment_method')
  return (
    <AppLayout>
      <Head title={receipt.receipt_number} />
      <PageWrapper>
        <PageShell>
          <Breadcrumb
            items={[
              { label: 'الرئيسية', href: '/dashboard' },
              { label: 'سندات القبض', href: '/finance/receipts' },
              { label: receipt.receipt_number },
            ]}
          />

          <PageHead
            icon={<Wallet className="size-6" />}
            title="تفاصيل سند القبض"
            subtitle="سند يوثّق دفعة محصّلة على فاتورة"
          />

          <motion.div variants={STACK} initial="initial" animate="animate" className="space-y-5">

            {/* Hero */}
            <motion.div variants={RISE}>
              <Hero
                icon={<Wallet className="size-8" />}
                title={<>سند القبض <span dir="ltr" className="font-mono text-[#dbb84e]">{receipt.receipt_number}</span></>}
                badges={
                  <Badge tone={T.success}>{paymentMethods.label(receipt.payment_method)}</Badge>
                }
                aside={<HeroAmount label="المبلغ المحصّل" value={receipt.amount_collected} />}
              />
            </motion.div>

            {/* Details */}
            <motion.div variants={RISE} className={CARD}>
              <CardHead icon={<ReceiptIcon className="size-[18px]" />} title="تفاصيل السند" />
              <div className="p-5">
                <div className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-x-6 gap-y-5">
                  <KV label="الفاتورة">
                    {receipt.invoice ? (
                      <button
                        onClick={() => router.visit(`/finance/invoices/${receipt.invoice!.id}`)}
                        className="group inline-flex items-center gap-1 rounded text-[#27406f] transition-colors hover:text-[#b8902a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9a227]/40"
                      >
                        <ReceiptIcon className="size-3.5" />
                        <span dir="ltr" className="font-mono">{receipt.invoice.invoice_number}</span>
                        <ChevronLeft className="size-3.5 opacity-0 transition-opacity group-hover:opacity-100" />
                      </button>
                    ) : '—'}
                  </KV>

                  <KV label="العميل">
                    <span className="inline-flex items-center gap-1.5">
                      <UserIcon className="size-3.5 text-[#8a94a6]" />
                      {receipt.client?.name ?? '—'}
                    </span>
                  </KV>

                  <KV label="طريقة السداد">
                    <span className="inline-flex items-center gap-1.5">
                      <CreditCard className="size-3.5 text-[#8a94a6]" />
                      {paymentMethods.label(receipt.payment_method)}
                    </span>
                  </KV>

                  <KV label="تاريخ السداد">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="size-3.5 text-[#8a94a6]" />
                      <span dir="ltr" className="tabular-nums">{receipt.paid_at ? new Date(receipt.paid_at).toLocaleDateString('ar-SA') : '—'}</span>
                    </span>
                  </KV>

                  <KV label="رقم العملية / المرجع">
                    <span className="inline-flex items-center gap-1.5">
                      <Hash className="size-3.5 text-[#8a94a6]" />
                      <span dir="ltr" className="tabular-nums">{receipt.reference_number ?? '—'}</span>
                    </span>
                  </KV>

                  <KV label="سجّله">
                    <span className="inline-flex items-center gap-1.5">
                      <UserIcon className="size-3.5 text-[#8a94a6]" />
                      {receipt.recorder?.name ?? '—'}
                    </span>
                  </KV>
                </div>

                {receipt.notes && (
                  <>
                    <hr className="my-5 border-0 border-t border-[#e3e8f0]" />
                    <FieldCard icon={<ScrollText className="size-4" />} label="ملاحظات" accent={T.neutral}>
                      {receipt.notes}
                    </FieldCard>
                  </>
                )}
              </div>
            </motion.div>

          </motion.div>
        </PageShell>
      </PageWrapper>
    </AppLayout>
  )
}
