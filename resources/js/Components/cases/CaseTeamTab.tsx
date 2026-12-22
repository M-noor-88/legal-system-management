import { useEffect, type FormEvent } from 'react'
import { router, useForm } from '@inertiajs/react'
import { UserPlus, X } from 'lucide-react'
import { Initial, Pill } from '@/Components/dashboard/kit'
import { Dialog } from '@/Components/ui/Dialog'
import { Field, inputClass, selectClass } from '@/Components/form/Field'
import { useConfirm } from '@/Components/ui/ConfirmDialog'
import { btn, ICON_ACTION } from '@/Components/ui/buttonStyles'
import { formatDay } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { CaseIdentity, CaseTeamRow } from '@/types/cases'

/**
 * The case team — the responsible lawyer as a fixed row, then the members.
 * The team coordinates the work; it does not change who may see the case.
 */
export function CaseTeamTab({ caseId, lawyer, team, canManage, onAdd }: {
  caseId: string
  lawyer: CaseIdentity['lawyer']
  team: CaseTeamRow[]
  canManage: boolean
  onAdd: () => void
}) {
  const { confirm, confirmDialog } = useConfirm()
  const members = team.filter((m) => m.user && m.user.id !== lawyer?.id)

  async function remove(m: CaseTeamRow) {
    const ok = await confirm({
      title: `إزالة «${m.user?.name}» من فريق القضية؟`,
      message: 'يُرفع العضو من فريق القضية فقط، ولا يتغيّر شيء آخر في ملفها.',
      confirmLabel: 'إزالة من الفريق',
      tone: 'danger',
    })
    if (ok) router.delete(`/cases/${caseId}/team/${m.id}`, { preserveScroll: true })
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 border-b border-line-2 p-3">
        <span className="text-[12.5px] text-muted">الفريق للتنسيق الداخلي — لا يغيّر من يرى القضية</span>
        {canManage && (
          <button type="button" onClick={onAdd} className={cn(btn('primary', 'sm'), 'ms-auto')}>
            <UserPlus aria-hidden="true" />إضافة عضو
          </button>
        )}
      </div>
      <ul>
        {lawyer && (
          <li className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2.5 px-4 py-2.5">
            <Initial size="md" name={lawyer.name} />
            <div className="min-w-0">
              <span className="block truncate text-[13px] font-bold text-ink">{lawyer.name}</span>
              <span className="text-[12px] text-subtle">المحامي المسؤول — يُغيَّر من «تعديل»</span>
            </div>
            <Pill tone="gold" dot={false}>مسؤول</Pill>
          </li>
        )}
        {members.map((m) => (
          <li key={m.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2.5 border-t border-line-2 px-4 py-2.5">
            <Initial size="md" name={m.user?.name} />
            <div className="min-w-0">
              <span className="block truncate text-[13px] font-bold text-ink">{m.user?.name}</span>
              <span className="text-[12px] text-subtle">{[m.role, m.since && `أُضيف ${formatDay(m.since)}`].filter(Boolean).join(' · ') || 'عضو في الفريق'}</span>
            </div>
            {canManage ? (
              <button type="button" onClick={() => void remove(m)} aria-label={`إزالة ${m.user?.name} من الفريق`} className={cn(ICON_ACTION, 'hover:border-transparent hover:bg-danger-soft hover:text-danger')}>
                <X className="size-4" aria-hidden="true" />
              </button>
            ) : <span />}
          </li>
        ))}
        {members.length === 0 && (
          <li className="border-t border-line-2 px-4 py-4 text-center text-[12.5px] text-subtle">لم يُضَف أعضاء إلى الفريق بعد.</li>
        )}
      </ul>
      {confirmDialog}
    </>
  )
}

/** Add a member — the candidates are the active holders of `cases.update`. */
export function TeamDialog({ caseId, open, onClose, candidates }: {
  caseId: string
  open: boolean
  onClose: () => void
  candidates: { id: string; name: string }[]
}) {
  const form = useForm({ user_id: '', role_in_case: '' })
  const { data, setData, errors, processing } = form

  useEffect(() => {
    if (open) { form.reset(); form.clearErrors?.() }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  function submit(e: FormEvent) {
    e.preventDefault()
    form.post(`/cases/${caseId}/team`, { preserveScroll: true, onSuccess: () => onClose() })
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      icon={<UserPlus />}
      title="إضافة عضو إلى الفريق"
      description="محامٍ مساعد أو مستشار يعمل على القضية."
      footer={(
        <>
          <button type="submit" form="team-form" disabled={processing || !data.user_id} className={btn('primary')}>إضافة</button>
          <button type="button" onClick={onClose} className={btn('ghost')}>إلغاء</button>
        </>
      )}
    >
      <form id="team-form" onSubmit={submit} noValidate className="grid gap-3.5">
        {candidates.length === 0 ? (
          <p className="text-[12.5px] text-subtle">لا أحد غير أعضاء الفريق الحاليين يملك صلاحية العمل على القضايا.</p>
        ) : (
          <Field id="tm-user" label="العضو" required error={errors.user_id}>
            {(a) => (
              <select {...a} className={selectClass(Boolean(errors.user_id))} value={data.user_id} onChange={(e) => setData('user_id', e.target.value)}>
                <option value="">اختر</option>
                {candidates.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
              </select>
            )}
          </Field>
        )}
        <Field id="tm-role" label="دوره في القضية" optional error={errors.role_in_case}>
          {(a) => <input {...a} className={inputClass(Boolean(errors.role_in_case))} value={data.role_in_case} onChange={(e) => setData('role_in_case', e.target.value)} maxLength={100} placeholder="محامٍ مساعد، مستشار…" />}
        </Field>
      </form>
    </Dialog>
  )
}
