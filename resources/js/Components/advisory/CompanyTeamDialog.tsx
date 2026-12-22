import { useForm } from '@inertiajs/react'
import { Loader2, UserPlus, ShieldAlert } from 'lucide-react'
import { useEffect } from 'react'
import { Modal } from '@/Components/ui/Modal'
import { FormField, Input, Select } from '@/Components/ui/FormField'
import { BTN, InfoNote, T } from '@/Components/shared/DetailKit'
import type { ClientLegalTeamMember, User } from '@/types/models'

/**
 * Add a member to the company's standing legal team, or change their role.
 *
 * Membership is not a label: it IS the `own` data scope for
 * `advisory.companies.view`, so adding someone here grants them this company's
 * legal file. The banner says so, because an operator who thinks they are
 * assigning a job title is making an access decision without knowing it.
 */
export function CompanyTeamDialog({ open, companyId, member, users, existingUserIds, onClose }: {
  open:            boolean
  companyId:       string
  /** null when adding a new member. */
  member:          ClientLegalTeamMember | null
  users:           Pick<User, 'id' | 'name'>[]
  /** Already on the team — excluded from the picker so the list is honest. */
  existingUserIds: string[]
  onClose:         () => void
}) {
  const { data, setData, post, put, processing, errors, reset, clearErrors } = useForm({
    user_id:      '',
    role_in_team: '',
  })

  useEffect(() => {
    if (!open) return
    clearErrors()
    setData({
      user_id:      member?.user_id ?? '',
      role_in_team: member?.role_in_team ?? '',
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, member?.id])

  function submit(e: React.FormEvent) {
    e.preventDefault()

    const done = { preserveScroll: true, onSuccess: () => { reset(); onClose() } }

    if (member) put(`/advisory/companies/${companyId}/team/${member.id}`, done)
    else post(`/advisory/companies/${companyId}/team`, done)
  }

  const selectable = member
    ? users
    : users.filter((u) => !existingUserIds.includes(u.id))

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={member ? 'تعديل دور العضو' : 'إضافة عضو للفريق القانوني'}
      subtitle={member?.user?.name}
      footer={
        <>
          <button type="button" onClick={submit} disabled={processing} className={BTN.primary}>
            {processing ? <Loader2 className="size-4 animate-spin" /> : <UserPlus className="size-4" />}
            {member ? 'حفظ الدور' : 'إضافة للفريق'}
          </button>
          <button type="button" onClick={onClose} className={BTN.ghost}>إلغاء</button>
        </>
      }
    >
      <form onSubmit={submit} noValidate className="space-y-4">
        {!member && (
          <InfoNote tone={T.info} icon={<ShieldAlert className="size-[18px]" />}>
            عضو الفريق القانوني يستطيع فتح الملف القانوني لهذه الشركة — العضوية هنا هي ما يمنح هذا الوصول.
          </InfoNote>
        )}

        <FormField
          label="عضو الفريق"
          required
          error={errors.user_id}
          htmlFor="team-user"
          describedById="team-user-msg"
          helper={!member && selectable.length === 0 ? 'كل المستخدمين النشطين أعضاء في هذا الفريق بالفعل.' : undefined}
        >
          <Select
            id="team-user"
            value={data.user_id}
            onChange={(e) => setData('user_id', e.target.value)}
            disabled={Boolean(member) || selectable.length === 0}
            error={!!errors.user_id}
            aria-invalid={!!errors.user_id}
            aria-describedby="team-user-msg"
          >
            <option value="">— اختر عضواً —</option>
            {selectable.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </Select>
        </FormField>

        <FormField
          label="الدور في الفريق"
          error={errors.role_in_team}
          htmlFor="team-role"
          describedById="team-role-msg"
          helper="وصفي فقط — لا يغيّر صلاحيات المستخدم في النظام."
        >
          <Input
            id="team-role"
            value={data.role_in_team}
            onChange={(e) => setData('role_in_team', e.target.value)}
            placeholder="مثال: مستشار رئيسي"
            maxLength={100}
            error={!!errors.role_in_team}
            aria-invalid={!!errors.role_in_team}
            aria-describedby="team-role-msg"
          />
        </FormField>
      </form>
    </Modal>
  )
}
