import { Link, useForm } from '@inertiajs/react'
import { Loader2, Save, UserRound } from 'lucide-react'
import { Field, inputClass, selectClass } from '@/Components/form/Field'
import { FormSection } from '@/Components/form/FormSection'
import { FormBar } from '@/Components/form/FormBar'
import { Switch } from '@/Components/form/Switch'
import { btn } from '@/Components/ui/buttonStyles'
import { PASSWORD_HINT } from '@/Components/account/passwordPolicy'
import type { RoleOption } from '@/types/users'

export interface UserFormData {
  name: string
  email: string
  role: string
  is_active: boolean
  password: string
  password_confirmation: string
  /** Edit only: switching off a holder of open work, said out loud (PLT-16 a). */
  acknowledge_custody: boolean
}

export interface UserFormAbilities {
  assignRole: boolean
  setPassword: boolean
  toggleActive: boolean
}

/**
 * The one staff-account form, for create and edit. Each sensitive field is its
 * own ability on the server (UserPolicy), and the form shows only the ones this
 * actor holds for this account — on one's own account none of them: role and
 * activation are somebody else's to change, the password is changed on «حسابي».
 *
 * There is no "must change password" switch: a password somebody else typed is
 * ALWAYS replaced at the owner's next sign-in (UserAccountService), so the
 * switch could only ever say one thing.
 */
export function UserForm({ mode, initial, roles, can, self = false, action, cancelHref, userId }: {
  mode: 'create' | 'edit'
  initial: UserFormData
  roles: RoleOption[]
  can: UserFormAbilities
  self?: boolean
  action: string
  cancelHref: string
  userId?: string
}) {
  const { data, setData, post, put, processing, errors } = useForm<UserFormData>(initial)
  const create = mode === 'create'
  const switchingOff = !create && initial.is_active && !data.is_active

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (create) post(action)
    else put(action)
  }

  let n = 0

  return (
    <form onSubmit={submit} noValidate className="grid gap-4">
      <FormSection n={++n} id="u-identity-h" title="البيانات الشخصية" description="اسم الموظف وبريده الذي يدخل به">
        <div className="grid grid-cols-1 gap-x-4 gap-y-3.5 min-[700px]:grid-cols-2">
          <Field id="u-name" label="الاسم الكامل" required error={errors.name}>
            {(a) => <input {...a} autoComplete="off" className={inputClass(Boolean(errors.name))} value={data.name} onChange={(e) => setData('name', e.target.value)} placeholder="اسم الموظف كاملاً" />}
          </Field>
          <Field id="u-email" label="البريد الإلكتروني" required error={errors.email}>
            {(a) => <input {...a} type="email" dir="ltr" autoComplete="off" className={inputClass(Boolean(errors.email), true)} value={data.email} onChange={(e) => setData('email', e.target.value)} placeholder="employee@firm.sa" />}
          </Field>
        </div>
      </FormSection>

      {self ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-info-line bg-info-soft px-4 py-3 text-[13px] text-info">
          <span>هذا حسابك: لا تغيّر دورك ولا حالتك بنفسك، وكلمة مرورك تُغيَّر من «حسابي» بإدخال الحالية.</span>
          <Link href="/account" className={btn('ghost', 'sm')}>
            <UserRound aria-hidden="true" />
            حسابي
          </Link>
        </div>
      ) : (
        (create || can.assignRole || can.toggleActive) && (
          <FormSection n={++n} id="u-access-h" title="الدور والحالة" description="الدور يحدّد صلاحيات الحساب">
            <div className="grid grid-cols-1 gap-x-4 gap-y-3.5 min-[700px]:grid-cols-2">
              {(create || can.assignRole) && (
                <Field id="u-role" label="الدور" required error={errors.role} hint="تظهر فقط الأدوار التي تملك منحها.">
                  {(a) => (
                    <select {...a} className={selectClass(Boolean(errors.role))} value={data.role} onChange={(e) => setData('role', e.target.value)}>
                      <option value="">— اختر الدور —</option>
                      {roles.map((r) => <option key={r.value} value={r.value}>{r.name}</option>)}
                    </select>
                  )}
                </Field>
              )}

              {(create || can.toggleActive) && (
                <div className="flex min-w-0 flex-col gap-[5px]">
                  <span id="u-active-l" className="text-[12.5px] font-bold text-ink-2">الحالة</span>
                  <div className="flex h-10 items-center justify-between gap-3 rounded-[9px] border border-line-input px-3">
                    <span className="text-[13.5px] text-ink">{data.is_active ? 'نشط — يستطيع الدخول' : 'معطَّل — لا يستطيع الدخول'}</span>
                    <Switch checked={data.is_active} onChange={(v) => setData('is_active', v)} labelledBy="u-active-l" />
                  </div>
                  {errors.is_active && <span role="alert" className="text-[12px] font-semibold text-danger">{errors.is_active}</span>}
                  {switchingOff && errors.is_active && (
                    <label className="mt-1 flex cursor-pointer items-start gap-2 text-[12.5px] font-semibold text-ink">
                      <input type="checkbox" checked={data.acknowledge_custody} onChange={(e) => setData('acknowledge_custody', e.target.checked)} className="mt-0.5 size-4 accent-navy-800" />
                      <span>
                        راجعتُ العهدة المفتوحة{userId && <> في <Link href={`/users/${userId}`} className="text-navy-700 underline underline-offset-2">ملفه</Link></>}، وأريد تعطيل الحساب.
                      </span>
                    </label>
                  )}
                </div>
              )}
            </div>
          </FormSection>
        )
      )}

      {!self && (create || can.setPassword) && (
        <FormSection
          n={++n}
          id="u-password-h"
          title={create ? 'كلمة المرور الأولى' : 'تعيين كلمة مرور جديدة'}
          description={create
            ? 'يدخل بها أول مرة ثم يُطلب منه اختيار كلمة مرور خاصة به.'
            : 'اتركها فارغة للإبقاء على الحالية. أي كلمة تعيّنها هنا تُنهي جلساته ويُطلب منه تغييرها عند الدخول.'}
        >
          <div className="grid grid-cols-1 gap-x-4 gap-y-3.5 min-[700px]:grid-cols-2">
            <Field id="u-password" label="كلمة المرور" required={create} optional={!create} error={errors.password} hint={PASSWORD_HINT}>
              {(a) => <input {...a} type="password" dir="ltr" autoComplete="new-password" className={inputClass(Boolean(errors.password), true)} value={data.password} onChange={(e) => setData('password', e.target.value)} />}
            </Field>
            <Field id="u-password-confirm" label="تأكيد كلمة المرور" required={create} optional={!create} error={errors.password_confirmation}>
              {(a) => <input {...a} type="password" dir="ltr" autoComplete="new-password" className={inputClass(Boolean(errors.password_confirmation), true)} value={data.password_confirmation} onChange={(e) => setData('password_confirmation', e.target.value)} />}
            </Field>
          </div>
        </FormSection>
      )}

      <FormBar>
        <button type="submit" disabled={processing} className={btn('primary')}>
          {processing ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Save aria-hidden="true" />}
          {create ? 'إضافة المستخدم' : 'حفظ التعديلات'}
        </button>
        <Link href={cancelHref} className={btn('ghost')}>إلغاء</Link>
      </FormBar>
    </form>
  )
}
