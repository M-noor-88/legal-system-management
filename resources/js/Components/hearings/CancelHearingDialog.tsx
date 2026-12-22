import { useEffect, useState } from 'react'
import { router } from '@inertiajs/react'
import { CalendarX, CircleAlert } from 'lucide-react'
import { Dialog } from '@/Components/ui/Dialog'
import { btn } from '@/Components/ui/buttonStyles'
import { formatWeekdayDay } from '@/lib/format'

/**
 * Cancelling a sitting — a native `<dialog>`, never `window.confirm` (UI-07).
 * The server refuses a sitting that already has minutes (DATA-16); its sentence
 * is shown here rather than lost behind a toast.
 */
export function CancelHearingDialog({ hearing, onClose }: {
  /** The sitting to cancel; null closes the dialog. */
  hearing: { id: string; date: string } | null
  onClose: () => void
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (hearing) setError(null)
  }, [hearing])

  function confirm() {
    if (!hearing) return
    router.post(`/hearings/${hearing.id}/cancel`, {}, {
      preserveScroll: true,
      onStart: () => setBusy(true),
      onFinish: () => setBusy(false),
      onSuccess: () => onClose(),
      onError: (errors) => setError(errors.cancel ?? 'تعذّر إلغاء الجلسة.'),
    })
  }

  return (
    <Dialog
      open={hearing !== null}
      onClose={onClose}
      tone="danger"
      icon={<CalendarX />}
      title={hearing ? `إلغاء جلسة ${formatWeekdayDay(hearing.date)}؟` : 'إلغاء الجلسة'}
      description="تبقى الجلسة في السجل بحالة «ملغاة»، ويتوقف تذكيرها."
      footer={(
        <>
          <button type="button" onClick={confirm} disabled={busy} className={btn('danger')}>إلغاء الجلسة</button>
          <button type="button" onClick={onClose} className={btn('ghost')}>تراجع</button>
        </>
      )}
    >
      {error && (
        <p role="alert" className="flex items-start gap-2 rounded-[10px] border border-danger-line bg-danger-soft px-3 py-2.5 text-[12.5px] font-semibold text-danger">
          <CircleAlert className="mt-px size-4 shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}
    </Dialog>
  )
}
