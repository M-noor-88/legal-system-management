import { useRef, useState, type DragEvent, type FormEvent } from 'react'
import { router, useForm } from '@inertiajs/react'
import { Download, FolderOpen, Trash2, Upload, X } from 'lucide-react'
import { Initial } from '@/Components/dashboard/kit'
import { Switch } from '@/Components/form/Switch'
import { inputClass } from '@/Components/form/Field'
import { ListEmpty } from '@/Components/list/PageHead'
import { LIST_TABLE, LIST_TBODY, LIST_TD, LIST_TH, LIST_THEAD } from '@/Components/list/tableStyles'
import { useConfirm } from '@/Components/ui/ConfirmDialog'
import { btn, ICON_ACTION } from '@/Components/ui/buttonStyles'
import { formatDay } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { CaseDocumentRow } from '@/types/cases'

/** What DocumentController::store accepts — mirrored so a wrong file never makes the trip. */
export const ALLOWED_TYPES = ['pdf', 'docx', 'xlsx', 'jpg', 'jpeg', 'png'] as const
export const MAX_BYTES = 20 * 1024 * 1024

/** The extension of a file name, lower-cased; '' when it has none. */
export function extensionOf(name: string): string {
  const dot = name.lastIndexOf('.')
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : ''
}

/**
 * The document's name from its file name, without the extension — the download
 * appends `.{file_type}` itself, so keeping it would save «عقد.pdf.pdf».
 */
export function nameFromFile(name: string): string {
  const dot = name.lastIndexOf('.')
  return (dot > 0 ? name.slice(0, dot) : name).trim()
}

/** Why a file cannot be uploaded, or null. */
export function fileProblem(file: File): string | null {
  if (!(ALLOWED_TYPES as readonly string[]).includes(extensionOf(file.name))) return 'نوع الملف غير مقبول — PDF أو Word أو Excel أو صورة.'
  if (file.size > MAX_BYTES) return 'حجم الملف يتجاوز 20 ميجابايت.'
  return null
}

const BADGE: Record<string, string> = {
  pdf: 'border-danger-line bg-danger-soft text-danger',
  docx: 'border-info-line bg-info-soft text-info',
  xlsx: 'border-success/20 bg-success-soft text-success',
}

/** A document type as a small labelled sheet — no emoji. */
function TypeBadge({ type }: { type: string | null }) {
  const t = (type ?? '').toLowerCase()
  return (
    <span aria-hidden="true" className={cn(
      'grid h-10 w-[34px] shrink-0 place-items-center rounded-md border font-mono text-[9.5px] font-extrabold uppercase',
      BADGE[t] ?? 'border-gold-100 bg-gold-50 text-gold-700',
    )}>
      {t || '—'}
    </span>
  )
}

export function CaseDocumentsTab({ caseId, documents, canUpload, canShare }: {
  caseId: string
  documents: CaseDocumentRow[]
  canUpload: boolean
  canShare: boolean
}) {
  const form = useForm<{ name: string; file: File | null }>({ name: '', file: null })
  const picker = useRef<HTMLInputElement>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
  const [saving, setSaving] = useState<string | null>(null)
  const [announce, setAnnounce] = useState('')
  const { confirm, confirmDialog } = useConfirm()

  function choose(file: File | undefined) {
    if (!file) return
    const why = fileProblem(file)
    setProblem(why)
    if (why) return
    form.setData({ file, name: nameFromFile(file.name) })
  }

  function onDrop(e: DragEvent) {
    e.preventDefault()
    setDragging(false)
    choose(e.dataTransfer.files?.[0])
  }

  function cancel() {
    form.reset()
    setProblem(null)
    if (picker.current) picker.current.value = ''
  }

  function upload(e: FormEvent) {
    e.preventDefault()
    if (!form.data.file) return
    form.post(`/cases/${caseId}/documents`, { forceFormData: true, preserveScroll: true, onSuccess: cancel })
  }

  function toggle(d: CaseDocumentRow) {
    router.patch(`/documents/${d.id}/toggle-share`, {}, {
      preserveScroll: true,
      onStart: () => setSaving(d.id),
      onFinish: () => setSaving(null),
      onSuccess: () => setAnnounce(d.shared ? `أُوقفت مشاركة «${d.name}» مع العميل` : `شوركت «${d.name}» مع العميل`),
      onError: () => setAnnounce('تعذّر تغيير المشاركة'),
    })
  }

  async function remove(d: CaseDocumentRow) {
    const ok = await confirm({
      title: `حذف «${d.name}» نهائياً؟`,
      message: 'يُحذف الملف من القرص الآمن ولا يمكن استعادته.',
      confirmLabel: 'حذف المستند',
      tone: 'danger',
    })
    if (ok) router.delete(`/documents/${d.id}`, { preserveScroll: true })
  }

  const error = problem ?? form.errors.file ?? null

  return (
    <div className="grid gap-4">
      {canUpload && (
        <div
          onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={cn('grid gap-3 rounded-xl border-[1.5px] border-dashed bg-surface-2 p-4 transition-colors', dragging ? 'border-navy-700 bg-navy-25' : 'border-line-strong')}
        >
          <div className="flex items-center gap-3.5">
            <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-[11px] border border-line bg-white text-navy-700"><Upload className="size-5" /></span>
            <div className="min-w-0 flex-1">
              <div className="font-bold text-ink">
                اسحب ملفاً هنا أو{' '}
                <button type="button" onClick={() => picker.current?.click()} className="rounded font-bold text-navy-700 underline-offset-2 hover:text-gold-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-500/70">اختر من جهازك</button>
              </div>
              <div className="text-[12px] text-subtle">PDF أو Word أو Excel أو صورة · حتى 20 ميجابايت · يُسمّى المستند تلقائياً باسم الملف ويمكن تعديله</div>
            </div>
            <input
              ref={picker}
              type="file"
              accept=".pdf,.docx,.xlsx,.jpg,.jpeg,.png"
              onChange={(e) => choose(e.target.files?.[0])}
              className="sr-only"
              tabIndex={-1}
              aria-label="اختيار ملف للرفع"
            />
          </div>

          {form.data.file && (
            <form onSubmit={upload} className="flex flex-wrap items-end gap-2" noValidate>
              <label className="flex min-w-[220px] flex-1 flex-col gap-[5px]">
                <span className="text-[12.5px] font-bold text-ink-2">اسم المستند</span>
                <input className={inputClass(Boolean(form.errors.name))} value={form.data.name} onChange={(e) => form.setData('name', e.target.value)} maxLength={255} />
              </label>
              <button type="submit" disabled={form.processing || !form.data.name.trim()} className={btn('primary')}>
                <Upload aria-hidden="true" />{form.processing ? 'جارٍ الرفع…' : 'رفع المستند'}
              </button>
              <button type="button" onClick={cancel} className={btn('ghost')}><X aria-hidden="true" />إلغاء</button>
            </form>
          )}
          {error && <p role="alert" className="text-[12px] font-semibold text-danger">{error}</p>}
        </div>
      )}

      {documents.length === 0 ? (
        <ListEmpty icon={<FolderOpen />} title="لا مستندات مرفقة">صحيفة الدعوى والمذكرات والأحكام تُحفظ هنا، وتُشارك مع العميل عبر بوابته عند الحاجة.</ListEmpty>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-line max-[760px]:overflow-visible">
          <table className={LIST_TABLE}>
            <thead className={LIST_THEAD}>
              <tr>
                <th scope="col" className={LIST_TH}>المستند</th>
                <th scope="col" className={LIST_TH}>رفعه</th>
                <th scope="col" className={LIST_TH}>التاريخ</th>
                <th scope="col" className={LIST_TH}>مشارَك مع العميل</th>
                <th scope="col" className={LIST_TH}><span className="sr-only">إجراءات</span></th>
              </tr>
            </thead>
            <tbody className={LIST_TBODY}>
              {documents.map((d) => (
                <tr key={d.id} className="group/row max-[760px]:block max-[760px]:border-b max-[760px]:border-line-2 max-[760px]:px-3.5 max-[760px]:py-3 max-[760px]:last:border-b-0">
                  <td data-l="المستند" className={LIST_TD}>
                    <div className="flex min-w-0 items-center gap-2.5">
                      <TypeBadge type={d.type} />
                      <div className="min-w-0">
                        <span className="block truncate font-bold text-ink">{d.name}</span>
                        <span className="text-[12px] uppercase text-subtle">{d.type ?? '—'}</span>
                      </div>
                    </div>
                  </td>
                  <td data-l="رفعه" className={LIST_TD}>
                    {d.clientUpload
                      ? <span className="text-ink-2">العميل</span>
                      : d.uploader ? <span className="inline-flex items-center gap-[7px] whitespace-nowrap"><Initial name={d.uploader} />{d.uploader}</span> : <span className="text-subtle">—</span>}
                  </td>
                  <td data-l="التاريخ" className={cn(LIST_TD, 'whitespace-nowrap')}>{formatDay(d.date)}</td>
                  <td data-l="مشارَك مع العميل" className={LIST_TD}>
                    {canShare ? (
                      <Switch
                        checked={d.shared}
                        disabled={saving === d.id}
                        onChange={() => toggle(d)}
                        label={`مشاركة ${d.name} مع العميل`}
                      />
                    ) : (
                      <span className={cn('text-[12.5px] font-bold', d.shared ? 'text-success' : 'text-subtle')}>{d.shared ? 'مشارَك' : 'غير مشارَك'}</span>
                    )}
                  </td>
                  <td className={LIST_TD}>
                    <div className="flex justify-end gap-1 max-[760px]:justify-start">
                      <a href={`/documents/${d.id}/download`} aria-label={`تنزيل ${d.name}`} className={ICON_ACTION}>
                        <Download className="size-4" aria-hidden="true" />
                      </a>
                      {d.can.delete && (
                        <button type="button" onClick={() => void remove(d)} aria-label={`حذف ${d.name}`} className={cn(ICON_ACTION, 'hover:border-transparent hover:bg-danger-soft hover:text-danger')}>
                          <Trash2 className="size-4" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="sr-only" aria-live="polite">{announce}</p>
      {confirmDialog}
    </div>
  )
}
