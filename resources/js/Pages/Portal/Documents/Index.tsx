import { useState } from 'react'
import { Head, useForm } from '@inertiajs/react'
import { motion } from 'framer-motion'
import { FileText, Download, Upload, Scale, Paperclip } from 'lucide-react'
import PortalLayout from '@/Layouts/PortalLayout'
import {
  CARD, T, RISE, STACK, Badge, PortalPageHead, PortalEmpty, BTN, fmtDate,
} from '@/Components/portal/PortalKit'
import { Modal } from '@/Components/ui/Modal'
import { cn } from '@/lib/utils'
import type { PortalCaseRef, PortalDocument } from '@/types/portal'

interface Props {
  documents: PortalDocument[]
  /** Open cases only — a closed case accepts no new documents. */
  cases: PortalCaseRef[]
}

function fileSize(bytes?: number | null): string {
  if (!bytes) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export default function PortalDocumentsIndex({ documents, cases }: Props) {
  const [open, setOpen] = useState(false)
  const form = useForm<{ case_id: string; name: string; file: File | null }>({
    case_id: cases[0]?.id ?? '',
    name: '',
    file: null,
  })

  const canUpload = cases.length > 0

  function submit(e: React.FormEvent) {
    e.preventDefault()
    form.post('/portal/documents', {
      forceFormData: true,
      onSuccess: () => { setOpen(false); form.reset() },
    })
  }

  const ready = form.data.case_id && form.data.name.trim() && form.data.file

  return (
    <PortalLayout title="المستندات">
      <Head title="مستنداتي" />

      <PortalPageHead
        icon={<FileText className="size-6" />}
        title="المستندات"
        subtitle={`${documents.length} مستند`}
        actions={
          canUpload ? (
            <button onClick={() => setOpen(true)} className={BTN.gold}>
              <Upload className="size-4" />
              رفع مستند
            </button>
          ) : undefined
        }
      />

      {documents.length === 0 ? (
        <div className={CARD}>
          <PortalEmpty
            icon={<FileText className="size-7" />}
            title="لا توجد مستندات"
            description={canUpload ? 'لا توجد مستندات مشتركة بعد. يمكنك رفع مستنداتك من زر «رفع مستند».' : 'سيظهر هنا كل مستند يشاركه معك المكتب.'}
          />
        </div>
      ) : (
        <motion.div variants={STACK} initial="initial" animate="animate" className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {documents.map((doc) => (
            <motion.a
              key={doc.id}
              variants={RISE}
              href={`/portal/documents/${doc.id}/download`}
              className={cn(CARD, 'group flex items-center justify-between gap-3 p-4 transition-all hover:-translate-y-0.5 hover:border-[#cfd6e2] hover:shadow-[0_8px_24px_rgba(22,35,63,0.10)]')}
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#16233f]/[0.05] text-[#27406f]">
                  <FileText className="size-5" />
                </span>
                <div className="min-w-0">
                  <div className="truncate text-[14px] font-bold text-[#1c2434]">{doc.name}</div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-[#8a94a6]">
                    <span className="uppercase">{doc.file_type}</span>
                    {doc.file_size ? <><span>·</span>{fileSize(doc.file_size)}</> : null}
                    {doc.case && <><span>·</span><span dir="ltr" className="font-mono text-[#27406f]">{doc.case.case_number}</span></>}
                    <span>·</span>{fmtDate(doc.created_at)}
                    {doc.is_client_upload && <Badge tone={T.info}>رفعته أنت</Badge>}
                  </div>
                </div>
              </div>
              <span className="grid size-9 shrink-0 place-items-center rounded-lg text-[#8a94a6] transition-colors group-hover:bg-[#16233f]/[0.06] group-hover:text-[#27406f]">
                <Download className="size-5" />
              </span>
            </motion.a>
          ))}
        </motion.div>
      )}

      {/* Upload modal */}
      <Modal open={open} onClose={() => setOpen(false)} title="رفع مستند جديد" subtitle="سيتمكّن المكتب من الاطلاع على المستند الذي ترفعه">
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-[13px] font-semibold text-[#1e2f54]">القضية <span className="text-[#d24a4a]">*</span></label>
            <div className="relative">
              <Scale className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <select
                value={form.data.case_id}
                onChange={(e) => form.setData('case_id', e.target.value)}
                className="h-10 w-full appearance-none rounded-lg border border-slate-200 bg-white pe-3 ps-9 text-sm text-slate-700 focus:border-[#111d3c] focus:outline-none focus:ring-2 focus:ring-[#111d3c]/15"
              >
                {cases.map((c) => (
                  <option key={c.id} value={c.id}>{c.case_number} — {c.subject}</option>
                ))}
              </select>
            </div>
            {form.errors.case_id && <p className="mt-1 text-xs text-[#d24a4a]">{form.errors.case_id}</p>}
          </div>

          <div>
            <label className="mb-1.5 block text-[13px] font-semibold text-[#1e2f54]">اسم المستند <span className="text-[#d24a4a]">*</span></label>
            <input
              type="text"
              value={form.data.name}
              onChange={(e) => form.setData('name', e.target.value)}
              placeholder="مثال: عقد الإيجار، صورة الهوية…"
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:border-[#111d3c] focus:outline-none focus:ring-2 focus:ring-[#111d3c]/15"
            />
            {form.errors.name && <p className="mt-1 text-xs text-[#d24a4a]">{form.errors.name}</p>}
          </div>

          <div>
            <label className="mb-1.5 block text-[13px] font-semibold text-[#1e2f54]">الملف <span className="text-[#d24a4a]">*</span></label>
            <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-3 transition-colors hover:border-[#c9a227] hover:bg-[#fffdf6]">
              <Paperclip className="size-4 text-slate-400" />
              <span className="flex-1 truncate text-sm text-slate-600">
                {form.data.file ? `${form.data.file.name} (${fileSize(form.data.file.size)})` : 'اختر ملفاً (PDF, DOCX, XLSX, JPG, PNG — حتى 20MB)'}
              </span>
              <input
                type="file"
                accept=".pdf,.docx,.xlsx,.jpg,.jpeg,.png"
                onChange={(e) => form.setData('file', e.target.files?.[0] ?? null)}
                className="hidden"
              />
            </label>
            {form.progress && (
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div className="h-full bg-[#c9a227] transition-all" style={{ width: `${form.progress.percentage}%` }} />
              </div>
            )}
            {form.errors.file && <p className="mt-1 text-xs text-[#d24a4a]">{form.errors.file}</p>}
          </div>

          <div className="flex items-center gap-3 border-t border-slate-100 pt-4">
            <button type="submit" disabled={!ready || form.processing} className={BTN.gold}>
              <Upload className="size-4" />
              رفع المستند
            </button>
            <button type="button" onClick={() => setOpen(false)} className={BTN.ghost}>إلغاء</button>
          </div>
        </form>
      </Modal>
    </PortalLayout>
  )
}
