import { router } from '@inertiajs/react'
import { Loader2, Undo2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Modal } from '@/Components/ui/Modal'
import { FormField, Textarea } from '@/Components/ui/FormField'
import { BTN } from '@/Components/shared/DetailKit'

export interface RejectTarget {
  id:             string
  request_number: string
  subject:        string
}

/**
 * Sending a reviewed request back to work.
 *
 * Rejection in advisory work is rework, not an end state (D-05), so what the
 * screen must capture is *why* — the server refuses the transition without it
 * (`rejection_reason`), and this dialog is where that requirement is met rather
 * than discovered as a 422.
 */
export function RejectRequestDialog({ target, onClose }: {
  /** Null closes the dialog. */
  target:  RejectTarget | null
  onClose: () => void
}) {
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    setReason('')
    setError(null)
    setSaving(false)
  }, [target])

  function submit() {
    if (!target) return

    if (!reason.trim()) {
      setError('سبب الإرجاع مطلوب — سيقرأه المستشار ليعرف المطلوب تعديله')
      return
    }

    setSaving(true)
    router.post(
      `/advisory/requests/${target.id}/transition`,
      { status: 'in_progress', reason },
      {
        preserveScroll: true,
        onSuccess: onClose,
        onError: (errors) => setError(errors.rejection_reason ?? Object.values(errors)[0] ?? 'تعذّر إرجاع الطلب'),
        onFinish: () => setSaving(false),
      },
    )
  }

  return (
    <Modal
      open={Boolean(target)}
      onClose={onClose}
      title="إرجاع الطلب إلى التنفيذ"
      subtitle={target ? `${target.request_number} — ${target.subject}` : undefined}
      footer={
        <>
          <button type="button" onClick={submit} disabled={saving} className={BTN.primary}>
            {saving ? <Loader2 className="size-4 animate-spin" /> : <Undo2 className="size-4" />}
            إرجاع مع السبب
          </button>
          <button type="button" onClick={onClose} className={BTN.ghost}>إلغاء</button>
        </>
      }
    >
      <FormField
        label="سبب الإرجاع"
        required
        error={error ?? undefined}
        htmlFor="reject-request-reason"
        describedById="reject-request-reason-msg"
        helper="يُحفظ السبب على الطلب ويظهر في صفحته حتى يُعتمد لاحقاً."
      >
        <Textarea
          id="reject-request-reason"
          value={reason}
          onChange={(e) => { setReason(e.target.value); setError(null) }}
          rows={4}
          maxLength={2000}
          placeholder="مثال: تحتاج المذكرة إلى إضافة سند نظامي للمادة الثالثة قبل الاعتماد."
          error={Boolean(error)}
          aria-invalid={Boolean(error)}
          aria-describedby="reject-request-reason-msg"
        />
      </FormField>
    </Modal>
  )
}
