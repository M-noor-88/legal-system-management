import { useForm } from '@inertiajs/react'
import { KeyRound, Loader2 } from 'lucide-react'
import { Field, inputClass } from '@/Components/form/Field'
import { FormSection } from '@/Components/form/FormSection'
import { btn } from '@/Components/ui/buttonStyles'
import { PASSWORD_HINT } from './passwordPolicy'

interface PasswordForm {
  current_password: string
  password: string
  password_confirmation: string
}

/**
 * Changing one's own password — the same form for staff and for the portal,
 * against the current password. The server holds the policy
 * (`Password::defaults()`); the hint only states it.
 */
export function PasswordChangeForm({ n, action, idPrefix }: {
  n: number
  /** `/account/password` or `/portal/account/password`. */
  action: string
  idPrefix: string
}) {
  const { data, setData, put, processing, errors, reset } = useForm<PasswordForm>({
    current_password: '',
    password: '',
    password_confirmation: '',
  })

  function submit(e: React.FormEvent) {
    e.preventDefault()
    put(action, {
      preserveScroll: true,
      onSuccess: () => reset(),
      onError: () => reset('password', 'password_confirmation'),
    })
  }

  return (
    <form onSubmit={submit} noValidate>
      <FormSection
        n={n}
        id={`${idPrefix}-pw-h`}
        title="كلمة المرور"
        description="تُنهى جلساتك على الأجهزة الأخرى عند التغيير، ويبقى هذا الجهاز داخلاً."
      >
        <div className="grid grid-cols-1 gap-x-4 gap-y-3.5 min-[700px]:grid-cols-3">
          <Field id={`${idPrefix}-current`} label="كلمة المرور الحالية" required error={errors.current_password}>
            {(a) => (
              <input {...a} type="password" dir="ltr" autoComplete="current-password" className={inputClass(Boolean(errors.current_password), true)}
                value={data.current_password} onChange={(e) => setData('current_password', e.target.value)} />
            )}
          </Field>
          <Field id={`${idPrefix}-new`} label="كلمة المرور الجديدة" required error={errors.password} hint={PASSWORD_HINT}>
            {(a) => (
              <input {...a} type="password" dir="ltr" autoComplete="new-password" className={inputClass(Boolean(errors.password), true)}
                value={data.password} onChange={(e) => setData('password', e.target.value)} />
            )}
          </Field>
          <Field id={`${idPrefix}-confirm`} label="تأكيد كلمة المرور الجديدة" required error={errors.password_confirmation}>
            {(a) => (
              <input {...a} type="password" dir="ltr" autoComplete="new-password" className={inputClass(Boolean(errors.password_confirmation), true)}
                value={data.password_confirmation} onChange={(e) => setData('password_confirmation', e.target.value)} />
            )}
          </Field>
        </div>
        <div>
          <button type="submit" disabled={processing} className={btn('primary')}>
            {processing ? <Loader2 className="animate-spin" aria-hidden="true" /> : <KeyRound aria-hidden="true" />}
            تغيير كلمة المرور
          </button>
        </div>
      </FormSection>
    </form>
  )
}
