import { router } from '@inertiajs/react'
import { Loader2, UserCheck } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Modal } from '@/Components/ui/Modal'
import { FormField, Select } from '@/Components/ui/FormField'
import { BTN } from '@/Components/shared/DetailKit'

export interface AssignTarget {
  id:             string
  request_number: string
  subject:        string
  assigned_to:    string | null
}

/**
 * Handing a request to an adviser.
 *
 * A dialog rather than a confirm because the mutation needs an input: "who".
 * Reassignment reuses the same surface — the current owner is pre-selected, so
 * the operator sees what they are changing rather than an empty box.
 */
export function AssignRequestDialog({ target, advisers, onClose }: {
  /** Null closes the dialog. */
  target:   AssignTarget | null
  advisers: { id: string; name: string }[]
  onClose:  () => void
}) {
  const [assignee, setAssignee] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  // Re-seed whenever a different row opens the dialog; without this the second
  // row inherits the first row's selection.
  useEffect(() => {
    setAssignee(target?.assigned_to ?? '')
    setError(null)
    setSaving(false)
  }, [target])

  function submit() {
    if (!target || !assignee) {
      setError('اختر مسؤول التنفيذ أولاً')
      return
    }

    setSaving(true)
    router.post(
      `/advisory/requests/${target.id}/assign`,
      { assigned_to: assignee },
      {
        preserveScroll: true,
        onSuccess: onClose,
        // Surface the server's own Arabic message rather than a generic one.
        onError: (errors) => setError(Object.values(errors)[0] ?? 'تعذّر إسناد الطلب'),
        onFinish: () => setSaving(false),
      },
    )
  }

  const reassigning = Boolean(target?.assigned_to)

  return (
    <Modal
      open={Boolean(target)}
      onClose={onClose}
      title={reassigning ? 'إعادة إسناد الطلب' : 'إسناد الطلب'}
      subtitle={target ? `${target.request_number} — ${target.subject}` : undefined}
      size="sm"
      footer={
        <>
          <button type="button" onClick={submit} disabled={saving} className={BTN.primary}>
            {saving ? <Loader2 className="size-4 animate-spin" /> : <UserCheck className="size-4" />}
            {reassigning ? 'إعادة الإسناد' : 'إسناد الطلب'}
          </button>
          <button type="button" onClick={onClose} className={BTN.ghost}>إلغاء</button>
        </>
      }
    >
      <FormField
        label="مسؤول التنفيذ"
        required
        error={error ?? undefined}
        htmlFor="assign-request-user"
        describedById="assign-request-user-msg"
        helper="الطلب الجديد ينتقل تلقائياً إلى «قيد التنفيذ» بمجرد إسناده، ويصل إشعار للمسؤول."
      >
        <Select
          id="assign-request-user"
          value={assignee}
          onChange={(e) => { setAssignee(e.target.value); setError(null) }}
          error={Boolean(error)}
          aria-invalid={Boolean(error)}
          aria-describedby="assign-request-user-msg"
        >
          <option value="">— اختر المسؤول —</option>
          {advisers.map((u) => (
            <option key={u.id} value={u.id}>{u.name}</option>
          ))}
        </Select>
      </FormField>
    </Modal>
  )
}
