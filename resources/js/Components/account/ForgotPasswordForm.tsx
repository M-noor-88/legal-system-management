import { Link, useForm } from '@inertiajs/react'
import { Loader2, Send } from 'lucide-react'
import { Field, inputClass } from '@/Components/form/Field'
import { btn } from '@/Components/ui/buttonStyles'
import { AUTH_PATHS, AuthShell, type AuthArea } from './AuthShell'

/**
 * «نسيت كلمة المرور» — ask for a link. The server answers the same sentence
 * whether or not the address has an account, and this form shows that
 * sentence as it comes; it never guesses.
 */
export function ForgotPasswordForm({ area }: { area: AuthArea }) {
  const paths = AUTH_PATHS[area]
  const { data, setData, post, processing, errors } = useForm({ email: '' })

  function submit(e: React.FormEvent) {
    e.preventDefault()
    post(paths.forgot, { preserveScroll: true })
  }

  return (
    <AuthShell
      area={area}
      title="نسيت كلمة المرور"
      subtitle="أدخل بريدك، وسنرسل إليه رابطاً لتعيين كلمة مرور جديدة."
      footer={<Link href={paths.login} className="font-semibold text-gold-400 hover:underline">العودة إلى تسجيل الدخول</Link>}
    >
      <form onSubmit={submit} noValidate className="grid gap-5">
        <Field id="fp-email" label="البريد الإلكتروني" required error={errors.email}>
          {(a) => (
            <input {...a} type="email" dir="ltr" autoComplete="email" autoFocus className={inputClass(Boolean(errors.email), true)}
              value={data.email} onChange={(e) => setData('email', e.target.value)} />
          )}
        </Field>

        <button type="submit" disabled={processing} className={btn('primary', 'lg', 'w-full')}>
          {processing ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Send aria-hidden="true" />}
          أرسل رابط التعيين
        </button>

        <p className="text-[12px] leading-[1.7] text-subtle">
          الرابط صالح لمدة ساعة ولمرة واحدة. إن لم تصلك الرسالة فراجع مجلد البريد غير المرغوب، أو تواصل مع المكتب.
        </p>
      </form>
    </AuthShell>
  )
}
