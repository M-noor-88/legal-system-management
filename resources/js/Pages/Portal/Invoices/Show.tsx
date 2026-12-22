import { useRef } from 'react'
import { Head, Link, useForm } from '@inertiajs/react'
import { motion } from 'framer-motion'
import {
  Receipt as ReceiptIcon, Download, ArrowRight, Landmark, Copy, Calendar, FileCheck, Wallet, CheckCircle2,
  Upload, Paperclip, FileText, CreditCard,
} from 'lucide-react'
import PortalLayout from '@/Layouts/PortalLayout'
import {
  CARD, T, BTN, RISE, STACK, Badge, CardHead, KV, Hero, HeroAmount, InfoNote, Money, fmtDate,
} from '@/Components/portal/PortalKit'
import { INVOICE_STATUS_LABELS, formatMoney } from '@/lib/invoices'
import { notify } from '@/lib/notify'
import { cn } from '@/lib/utils'
import type { PaymentProof } from '@/types/models'
import type { PortalInvoiceDetail } from '@/types/portal'

interface Props {
  invoice: PortalInvoiceDetail
  office: { office_name: string; tax_number: string; bank_name: string | null; bank_iban: string | null } | null
  proofs?: PaymentProof[]
}

function fmtSize(bytes: number): string {
  if (bytes >= 1_048_576) return `${(bytes / 1_048_576).toFixed(1)} م.ب`
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} ك.ب`
  return `${bytes} بايت`
}

const INVOICE_TONE: Record<string, string> = {
  draft: T.neutral, sent: T.info, partially_paid: T.warning, paid: T.success, overdue: T.danger,
}

export default function PortalInvoiceShow({ invoice, office, proofs = [] }: Props) {
  const items = invoice.items ?? []
  const receipts = invoice.receipts ?? []

  const total = parseFloat(invoice.total)
  const paid = receipts.reduce((s, r) => s + parseFloat(r.amount_collected), 0)
  const remaining = Math.max(0, Math.round((total - paid) * 100) / 100)
  const isPaid = invoice.status === 'paid'

  const fileRef = useRef<HTMLInputElement>(null)
  const upload = useForm<{ file: File | null; note: string }>({ file: null, note: '' })

  function submitProof(e: React.FormEvent) {
    e.preventDefault()
    if (!upload.data.file) {
      notify.error('يُرجى اختيار ملف أو صورة أولاً')
      return
    }
    upload.post(`/portal/invoices/${invoice.id}/proofs`, {
      forceFormData: true,
      preserveScroll: true,
      onSuccess: () => {
        upload.reset('file', 'note')
        if (fileRef.current) fileRef.current.value = ''
      },
    })
  }

  function copyIban() {
    if (office?.bank_iban) {
      navigator.clipboard?.writeText(office.bank_iban.replace(/\s/g, ''))
        .then(() => notify.success('تم نسخ رقم الآيبان'))
        .catch(() => {})
    }
  }

  return (
    <PortalLayout title="تفاصيل الفاتورة">
      <Head title={invoice.invoice_number} />

      <Link href="/portal/invoices" className="mb-4 inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#5b6677] transition-colors hover:text-[#b8902a]">
        <ArrowRight className="size-4" />
        عودة إلى الفواتير
      </Link>

      <motion.div variants={STACK} initial="initial" animate="animate" className="space-y-5">
        {/* Hero */}
        <motion.div variants={RISE}>
          <Hero
            icon={<ReceiptIcon className="size-8" />}
            title={<>الفاتورة <span dir="ltr" className="font-mono text-[#dbb84e]">{invoice.invoice_number}</span></>}
            badges={<>
              <Badge tone={INVOICE_TONE[invoice.status] ?? T.neutral}>{INVOICE_STATUS_LABELS[invoice.status] ?? invoice.status}</Badge>
              {invoice.contract && <Badge tone={T.neutral}>العقد {invoice.contract.contract_number}</Badge>}
            </>}
            aside={<HeroAmount label="الإجمالي (شامل الضريبة)" value={invoice.total} />}
          />
        </motion.div>

        <div className="flex flex-wrap items-center gap-2.5">
          <a href={`/portal/invoices/${invoice.id}/pdf`} target="_blank" rel="noreferrer" className={BTN.ghost}>
            <Download className="size-4" />
            تنزيل الفاتورة PDF
          </a>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {/* Items + totals */}
          <motion.div variants={RISE} className={cn(CARD, 'lg:col-span-2')}>
            <CardHead icon={<ReceiptIcon className="size-[18px]" />} title="بنود الفاتورة"
              action={<span className="text-[12.5px] text-[#8a94a6]">{items.length} بند</span>} />
            <div className="p-5">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-[#e3e8f0] text-[12px] uppercase text-[#8a94a6]">
                      <th className="px-3 py-2.5 text-right font-semibold">البند</th>
                      <th className="px-3 py-2.5 text-right font-semibold">الكمية</th>
                      <th className="px-3 py-2.5 text-right font-semibold">سعر الوحدة</th>
                      <th className="px-3 py-2.5 text-right font-semibold">الإجمالي</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item) => (
                      <tr key={item.id} className="border-b border-[#eef1f6]">
                        <td className="px-3 py-2.5 text-[#1c2434]">{item.description}</td>
                        <td className="px-3 py-2.5 tabular-nums text-[#5b6677]" dir="ltr">{Number(item.quantity)}</td>
                        <td className="px-3 py-2.5 tabular-nums text-[#5b6677]" dir="ltr">{formatMoney(item.unit_price)}</td>
                        <td className="px-3 py-2.5 font-semibold tabular-nums text-[#16233f]" dir="ltr">{formatMoney(item.total)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                <Mini label="قبل الضريبة" value={parseFloat(invoice.subtotal)} />
                <Mini label="ضريبة القيمة المضافة 15%" value={parseFloat(invoice.tax_amount)} />
                <Mini label="الإجمالي المستحق" value={total} highlight />
              </div>
            </div>
          </motion.div>

          {/* Side info */}
          <motion.div variants={RISE} className={cn(CARD, 'self-start')}>
            <CardHead icon={<Calendar className="size-[18px]" />} title="معلومات الفاتورة" />
            <div className="space-y-4 p-5">
              <KV label="تاريخ الإصدار">{fmtDate(invoice.issued_at)}</KV>
              <KV label="تاريخ الاستحقاق">{fmtDate(invoice.due_at)}</KV>
              {invoice.contract && (
                <KV label="العقد المرتبط">
                  <Link href={`/portal/contracts/${invoice.contract.id}`} className="inline-flex items-center gap-1 font-mono text-[#27406f] hover:text-[#b8902a]" dir="ltr">
                    <FileCheck className="size-3.5" />
                    {invoice.contract.contract_number}
                  </Link>
                </KV>
              )}
              <div className="border-t border-[#eef1f6] pt-3">
                <div className="mb-1 flex items-center justify-between text-[13px]">
                  <span className="text-[#8a94a6]">المدفوع</span>
                  <span className="font-bold text-[#1f9d6b]"><Money value={paid} /> ريال</span>
                </div>
                <div className="flex items-center justify-between text-[13px]">
                  <span className="text-[#8a94a6]">المتبقّي</span>
                  <span className={cn('font-bold', remaining > 0 ? 'text-[#d24a4a]' : 'text-[#1f9d6b]')}><Money value={remaining} /> ريال</span>
                </div>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Bank transfer card (Gap #2 — no e-payment button) */}
        {!isPaid && remaining > 0 && (
          <motion.div variants={RISE} className={cn(CARD, 'overflow-hidden')}>
            <CardHead icon={<Landmark className="size-[18px]" />} title="طريقة السداد — تحويل بنكي" iconClass="bg-[#f6edd2] text-[#b8902a]" />
            <div className="space-y-4 p-5">
              <InfoNote tone={T.info} icon={<Wallet className="size-[18px]" />}>
                للسداد، يُرجى تحويل مبلغ <strong className="font-bold"><Money value={remaining} /> ريال</strong> إلى الحساب البنكي للمكتب أدناه،
                مع كتابة رقم الفاتورة <span dir="ltr" className="font-mono font-bold">{invoice.invoice_number}</span> في خانة المرجع/الملاحظات.
              </InfoNote>

              {office ? (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <BankField label="اسم المستفيد">{office.office_name}</BankField>
                  <BankField label="البنك">{office.bank_name ?? '—'}</BankField>
                  <BankField label="الرقم الضريبي"><span dir="ltr" className="font-mono">{office.tax_number}</span></BankField>
                  <div className="rounded-xl border border-[#c9a227]/30 bg-gradient-to-br from-[#f6edd2] to-[#fbf6e6] p-4">
                    <div className="mb-1 text-[12.5px] text-[#8a94a6]">رقم الآيبان (IBAN)</div>
                    {office.bank_iban ? (
                      <div className="flex items-center justify-between gap-2">
                        <span dir="ltr" className="font-mono text-[14px] font-bold tracking-wide text-[#16233f]">{office.bank_iban}</span>
                        <button onClick={copyIban} title="نسخ" className="grid size-8 shrink-0 place-items-center rounded-lg bg-white text-[#b8902a] ring-1 ring-inset ring-[#c9a227]/25 transition-colors hover:bg-[#fffdf6]">
                          <Copy className="size-4" />
                        </button>
                      </div>
                    ) : <span className="text-[#8a94a6]">غير متوفر — تواصل مع المكتب</span>}
                  </div>
                </div>
              ) : (
                <p className="text-sm text-[#8a94a6]">تفاصيل الحساب البنكي غير متوفرة حالياً — يُرجى التواصل مع المكتب.</p>
              )}

              <p className="text-[12.5px] text-[#8a94a6]">
                بعد إتمام التحويل، سيقوم المكتب بتسجيل سند القبض وسيصلك إشعار بتأكيد استلام الدفعة.
              </p>
            </div>
          </motion.div>
        )}

        {/* Coming-soon e-payment hint (temporary until a gateway is wired) */}
        {!isPaid && (
          <motion.div variants={RISE}>
            <div className="overflow-hidden rounded-xl border border-[#c9a227]/30 bg-gradient-to-l from-[#fbf6e6] via-white to-white p-4">
              <div className="flex items-start gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#f6edd2] text-[#b8902a]">
                  <CreditCard className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-bold text-[#1c2434]">الدفع الإلكتروني المباشر</p>
                    <span className="rounded-full bg-[#c9a227]/15 px-2 py-0.5 text-[10px] font-extrabold text-[#b8902a]">قريباً</span>
                  </div>
                  <p className="mt-1 text-[12.5px] leading-relaxed text-[#5b6677]">
                    نعمل على تمكين الدفع المباشر بالبطاقة و«مدى» وApple Pay من هذه الصفحة. حالياً يمكنك التحويل البنكي أعلاه ثم رفع إثبات الدفع أدناه ليتحقّق المكتب منه.
                  </p>
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {/* Upload proof of payment */}
        {!isPaid && (
          <motion.div variants={RISE} className={CARD}>
            <CardHead icon={<Upload className="size-[18px]" />} title="رفع إثبات الدفع" iconClass="bg-[#e6f0fb] text-[#2f76c4]" />
            <div className="space-y-4 p-5">
              <InfoNote tone={T.info} icon={<Paperclip className="size-[18px]" />}>
                بعد التحويل البنكي، ارفع صورة الإيصال أو ملف PDF ليتأكّد المكتب من دفعتك ويسجّل السداد.
                <span className="mt-1 block text-[11.5px] text-[#8a94a6]">الملفات المقبولة: PDF · JPG · PNG · WEBP — بحدّ أقصى 10 ميغابايت.</span>
              </InfoNote>

              <form onSubmit={submitProof} className="space-y-3">
                <input
                  ref={fileRef}
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,.webp"
                  className="hidden"
                  onChange={(e) => upload.setData('file', e.target.files?.[0] ?? null)}
                />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className={cn(
                    'flex w-full items-center gap-3 rounded-xl border-2 border-dashed px-4 py-3.5 text-right transition-colors',
                    upload.data.file ? 'border-[#2f76c4]/40 bg-[#e6f0fb]/40' : 'border-[#d3dae6] bg-[#fafbfd] hover:border-[#b8902a]/50',
                  )}
                >
                  <span className={cn('grid size-9 shrink-0 place-items-center rounded-lg', upload.data.file ? 'bg-[#2f76c4] text-white' : 'bg-[#eef1f6] text-[#8a94a6]')}>
                    <Paperclip className="size-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-[#1c2434]">
                      {upload.data.file ? upload.data.file.name : 'اختر ملفاً أو صورة'}
                    </span>
                    <span className="block text-[11.5px] text-[#8a94a6]">
                      {upload.data.file ? fmtSize(upload.data.file.size) : 'اضغط للاختيار من جهازك'}
                    </span>
                  </span>
                </button>
                {upload.errors.file && <p className="text-xs font-semibold text-[#d24a4a]">{upload.errors.file}</p>}

                <textarea
                  value={upload.data.note}
                  onChange={(e) => upload.setData('note', e.target.value)}
                  rows={2}
                  placeholder="ملاحظة اختيارية (مثل: رقم التحويل أو تاريخه)"
                  className="w-full rounded-xl border border-[#e3e8f0] bg-white px-3.5 py-2.5 text-sm text-[#1c2434] placeholder:text-[#a3abba] focus:border-[#2f76c4] focus:outline-none focus:ring-2 focus:ring-[#2f76c4]/20"
                />

                <button type="submit" disabled={upload.processing} className={BTN.primary}>
                  <Upload className="size-4" />
                  {upload.processing ? 'جارٍ الرفع…' : 'رفع الإثبات'}
                </button>
              </form>
            </div>
          </motion.div>
        )}

        {/* Uploaded proofs */}
        {proofs.length > 0 && (
          <motion.div variants={RISE} className={CARD}>
            <CardHead icon={<FileText className="size-[18px]" />} title="إثباتات الدفع المرفوعة"
              action={<span className="text-[12.5px] text-[#8a94a6]">{proofs.length}</span>} />
            <div className="space-y-2.5 p-5">
              {proofs.map((p) => (
                <a
                  key={p.id}
                  href={`/portal/invoices/${invoice.id}/proofs/${p.id}/download`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between gap-3 rounded-xl border border-[#eef1f6] bg-[#fafbfd] p-3.5 transition-colors hover:border-[#2f76c4]/40 hover:bg-white"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#e6f0fb] text-[#2f76c4]">
                      <FileText className="size-[18px]" />
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-[13px] font-semibold text-[#1c2434]">{p.original_name}</div>
                      <div className="mt-0.5 text-[11.5px] text-[#8a94a6]">
                        {fmtSize(p.file_size)} · {fmtDate(p.created_at)}{p.note ? ` · ${p.note}` : ''}
                      </div>
                    </div>
                  </div>
                  <Download className="size-4 shrink-0 text-[#8a94a6]" />
                </a>
              ))}
            </div>
          </motion.div>
        )}

        {isPaid && (
          <motion.div variants={RISE}>
            <InfoNote tone={T.success} icon={<CheckCircle2 className="size-[18px]" />}>
              تم سداد هذه الفاتورة بالكامل. شكراً لك.
            </InfoNote>
          </motion.div>
        )}

        {/* Payment history */}
        <motion.div variants={RISE} className={CARD}>
          <CardHead icon={<Wallet className="size-[18px]" />} title="سجل المدفوعات"
            action={<span className="text-[12.5px] text-[#8a94a6]">{receipts.length} دفعة</span>} />
          <div className="p-5">
            {receipts.length === 0 ? (
              <p className="py-4 text-center text-sm text-[#8a94a6]">لم تُسجَّل أي دفعة على هذه الفاتورة بعد</p>
            ) : (
              <div className="space-y-2.5">
                {receipts.map((r) => (
                  <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#eef1f6] bg-[#fafbfd] p-3.5">
                    <div className="flex items-center gap-3">
                      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#e4f6ee] text-[#1f9d6b]">
                        <CheckCircle2 className="size-[18px]" />
                      </span>
                      <div>
                        <div dir="ltr" className="text-right font-mono text-[13px] font-bold text-[#1e2f54]">{r.receipt_number}</div>
                        <div className="mt-0.5 text-[12px] text-[#8a94a6]">{r.payment_method_label ?? '—'} · {fmtDate(r.paid_at)}</div>
                      </div>
                    </div>
                    <span className="text-[15px] font-extrabold text-[#1f9d6b]"><Money value={r.amount_collected} /> ريال</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </motion.div>
      </motion.div>
    </PortalLayout>
  )
}

function Mini({ label, value, highlight }: { label: string; value: number; highlight?: boolean }) {
  return (
    <div className={cn('rounded-lg border p-3', highlight ? 'border-[#c9a227]/40 bg-[#c9a227]/5' : 'border-[#e3e8f0] bg-[#fafbfd]')}>
      <p className="mb-0.5 text-[11.5px] text-[#8a94a6]">{label}</p>
      <p dir="ltr" className={cn('text-[14px] font-bold tabular-nums', highlight ? 'text-[#16233f]' : 'text-[#5b6677]')}>{formatMoney(value)}</p>
    </div>
  )
}

function BankField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-[#e3e8f0] bg-[#fafbfd] p-4">
      <div className="mb-1 text-[12.5px] text-[#8a94a6]">{label}</div>
      <div className="text-[14px] font-semibold text-[#1c2434]">{children}</div>
    </div>
  )
}
