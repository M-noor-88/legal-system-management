import { forwardRef, type FormEvent } from 'react'
import { router, useForm } from '@inertiajs/react'
import { MessageSquare, Send, Trash2 } from 'lucide-react'
import { Initial } from '@/Components/dashboard/kit'
import { textareaClass } from '@/Components/form/Field'
import { ListEmpty } from '@/Components/list/PageHead'
import { useConfirm } from '@/Components/ui/ConfirmDialog'
import { btn, ICON_ACTION } from '@/Components/ui/buttonStyles'
import { formatDay } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { CaseNoteRow } from '@/types/cases'

/**
 * The file's internal notes — never shown on the portal. A note is deleted by
 * its author only (SEC-19); the server's `can.delete` already says so.
 */
export const CaseNotesTab = forwardRef<HTMLTextAreaElement, {
  caseId: string
  notes: CaseNoteRow[]
  canAdd: boolean
}>(function CaseNotesTab({ caseId, notes, canAdd }, composer) {
  const form = useForm({ content: '' })
  const { confirm, confirmDialog } = useConfirm()

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!form.data.content.trim()) return
    form.post(`/cases/${caseId}/notes`, { preserveScroll: true, onSuccess: () => form.reset() })
  }

  async function remove(n: CaseNoteRow) {
    const ok = await confirm({
      title: 'حذف الملاحظة؟',
      message: 'تُحذف ملاحظتك من ملف القضية نهائياً.',
      confirmLabel: 'حذف الملاحظة',
      tone: 'danger',
    })
    if (ok) router.delete(`/cases/${caseId}/notes/${n.id}`, { preserveScroll: true })
  }

  return (
    <>
      {notes.length === 0 ? (
        <ListEmpty icon={<MessageSquare />} title="لا ملاحظات بعد">ما يحتاج الفريق أن يعرفه عن القضية ولا يصل إلى العميل.</ListEmpty>
      ) : (
        <ul>
          {notes.map((n) => (
            <li key={n.id} className="grid grid-cols-[30px_minmax(0,1fr)_auto] gap-2.5 border-t border-line-2 px-4 py-3.5 first:border-t-0">
              <Initial size="md" name={n.author?.name} />
              <div className="min-w-0">
                <div className="font-bold text-ink">
                  {n.author?.name ?? 'مستخدم محذوف'}
                  {n.date && <span className="text-[12px] font-normal text-muted"> · {formatDay(n.date)}</span>}
                </div>
                <p className="mt-1 whitespace-pre-line text-[13.5px] leading-[1.9] text-ink">{n.content}</p>
              </div>
              {n.can.delete ? (
                <button type="button" onClick={() => void remove(n)} aria-label="حذف الملاحظة" className={cn(ICON_ACTION, 'hover:border-transparent hover:bg-danger-soft hover:text-danger')}>
                  <Trash2 className="size-4" aria-hidden="true" />
                </button>
              ) : <span />}
            </li>
          ))}
        </ul>
      )}

      {canAdd && (
        <form onSubmit={submit} noValidate className="grid gap-2 rounded-b-xl border-t border-line-2 bg-surface-2 px-4 py-3.5 print:hidden">
          <label htmlFor="cf-note" className="text-[12.5px] font-bold text-ink-2">ملاحظة جديدة</label>
          <textarea
            ref={composer}
            id="cf-note"
            aria-describedby="cf-note-hint"
            aria-invalid={form.errors.content ? true : undefined}
            className={cn(textareaClass(Boolean(form.errors.content)), 'min-h-[70px]')}
            value={form.data.content}
            onChange={(e) => form.setData('content', e.target.value)}
            maxLength={5000}
            placeholder="ما الجديد في القضية؟ تظهر الملاحظة للفريق فقط، ولا تصل للعميل."
          />
          {form.errors.content && <span className="text-[12px] font-semibold text-danger">{form.errors.content}</span>}
          <div className="flex items-center justify-between gap-2">
            <span id="cf-note-hint" className="text-[12px] text-subtle">داخلية · لا تظهر في البوابة</span>
            <button type="submit" disabled={form.processing || !form.data.content.trim()} className={btn('primary', 'sm')}>
              <Send aria-hidden="true" />إضافة
            </button>
          </div>
        </form>
      )}
      {confirmDialog}
    </>
  )
})
