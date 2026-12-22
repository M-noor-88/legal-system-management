import { Link, useForm } from '@inertiajs/react'
import { KeyRound, Loader2 } from 'lucide-react'
import { Field, inputClass } from '@/Components/form/Field'
import { btn } from '@/Components/ui/buttonStyles'
import { AUTH_PATHS, AuthShell, type AuthArea } from './AuthShell'
import { PASSWORD_HINT } from './passwordPolicy'

/**
 * Setting a new password from the e-mailed link. The token and the address
 * arrive in the link; a refused link comes back as an error under the e-mail
 * field with the way forward («اطلب رابطاً جديداً»).
 */
export function ResetPasswordForm({ area, token, email }: { area: AuthArea; token: string; email: string }) {
  const paths = AUTH_PATHS[area]
  const { data, setData, post, processing, errors, reset } = useForm({
    token,
    email,
    password: '',
    password_confirmation: '',
  })

  function submit(e: React.FormEvent) {
    e.preventDefault()
    post(paths.reset, { onError: () => reset('password', 'password_confirmation') })
  }

  return (
    <AuthShell
      area={area}
      title="تعيين كلمة مرور جديدة"
      subtitle="بعد الحفظ تُنهى جلساتك على كل الأجهزة، وتدخل بكلمة المرور الجديدة."
      footer={<Link href={paths.forgot} className="font-semibold text-gold-400 hover:underline">طلب رابط جديد</Link>}
    >
      <form onSubmit={submit} noValidate className="grid gap-5">
        <Field id="rp-email" label="البريد الإلكتروني" required error={errors.email}>
          {(a) => (
            <input {...a} type="email" dir="ltr" autoComplete="email" className={inputClass(Boolean(errors.email), true)}
              value={data.email} onChange={(e) => setData('email', e.target.value)} />
          )}
        </Field>
        <Field id="rp-password" label="كلمة المرور الجديدة" required error={errors.password} hint={PASSWORD_HINT}>
          {(a) => (
            <input {...a} type="password" dir="ltr" autoComplete="new-password" autoFocus className={inputClass(Boolean(errors.password), true)}
              value={data.password} onChange={(e) => setData('password', e.target.value)} />
          )}
        </Field>
        <Field id="rp-confirm" label="تأكيد كلمة المرور" required error={errors.password_confirmation}>
          {(a) => (
            <input {...a} type="password" dir="ltr" autoComplete="new-password" className={inputClass(Boolean(errors.password_confirmation), true)}
              value={data.password_confirmation} onChange={(e) => setData('password_confirmation', e.target.value)} />
          )}
        </Field>

        <button type="submit" disabled={processing} className={btn('primary', 'lg', 'w-full')}>
          {processing ? <Loader2 className="animate-spin" aria-hidden="true" /> : <KeyRound aria-hidden="true" />}
          حفظ كلمة المرور
        </button>
      </form>
    </AuthShell>
  )
}
