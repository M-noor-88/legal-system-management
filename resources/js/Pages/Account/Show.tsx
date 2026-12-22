import { Head, useForm } from '@inertiajs/react'
import { Loader2, Save, UserRound } from 'lucide-react'
import AppLayout from '@/Layouts/AppLayout'
import { PageHead } from '@/Components/list/PageHead'
import { Field, inputClass } from '@/Components/form/Field'
import { FormSection } from '@/Components/form/FormSection'
import { btn } from '@/Components/ui/buttonStyles'
import { PasswordChangeForm } from '@/Components/account/PasswordChangeForm'
import { ForcedChangeNotice } from '@/Components/account/ForcedChangeNotice'
import { ReadOnlyField } from '@/Components/account/ReadOnlyField'
import type { PageProps } from '@/types/inertia'

interface Props extends PageProps {
  account: {
    name: string
    email: string
    phone: string | null
    role_label: string | null
    last_login_at: string | null
  }
  /** A password somebody else set — every other page leads back here until it changes. */
  mustChangePassword: boolean
}

/**
 * «حسابي» — the signed-in staff member's own account. Name and mobile are
 * theirs; the e-mail and the role are the office's and are only shown.
 */
export default function AccountShow({ account, mustChangePassword }: Props) {
  const profile = useForm({ name: account.name, phone: account.phone ?? '' })
  // Against what the server holds now — after a save `account` refreshes, so
  // the button settles back to disabled (useForm's isDirty keeps the old baseline).
  const changed = profile.data.name !== account.name || profile.data.phone !== (account.phone ?? '')

  function saveProfile(e: React.FormEvent) {
    e.preventDefault()
    profile.put('/account', { preserveScroll: true })
  }

  const profileSection = (
    <form onSubmit={saveProfile} noValidate>
      <FormSection
        n={mustChangePassword ? 2 : 1}
        id="acc-profile-h"
        title="بياناتي"
        description="الجوال يفعّل إشعارات الرسائل النصية وواتساب في تفضيلات الإشعارات."
      >
        <div className="grid grid-cols-1 gap-x-4 gap-y-3.5 min-[700px]:grid-cols-2">
          <Field id="acc-name" label="الاسم" required error={profile.errors.name}>
            {(a) => (
              <input {...a} type="text" autoComplete="name" className={inputClass(Boolean(profile.errors.name))}
                value={profile.data.name} onChange={(e) => profile.setData('name', e.target.value)} />
            )}
          </Field>
          <Field id="acc-phone" label="رقم الجوال" optional error={profile.errors.phone} hint={<>مثل <span dir="ltr" className="inline-block">+966501234567</span> أو <span dir="ltr" className="inline-block">0501234567</span></>}>
            {(a) => (
              <input {...a} type="tel" dir="ltr" inputMode="tel" autoComplete="tel" className={inputClass(Boolean(profile.errors.phone), true)}
                value={profile.data.phone} onChange={(e) => profile.setData('phone', e.target.value)} />
            )}
          </Field>
          <ReadOnlyField label="البريد الإلكتروني" ltr value={account.email} note="يغيّره من يدير حسابات المستخدمين." />
          <ReadOnlyField label="الدور الوظيفي" value={account.role_label ?? '—'} />
        </div>
        <div>
          <button type="submit" disabled={profile.processing || !changed} className={btn('primary')}>
            {profile.processing ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Save aria-hidden="true" />}
            حفظ البيانات
          </button>
        </div>
      </FormSection>
    </form>
  )

  const passwordSection = <PasswordChangeForm n={mustChangePassword ? 1 : 2} action="/account/password" idPrefix="acc" />

  return (
    <AppLayout title="حسابي">
      <Head title="حسابي" />

      <div className="px-4 pb-12 pt-4 sm:px-6 sm:pb-14 sm:pt-[22px]">
        <PageHead icon={<UserRound />} title="حسابي" sub="بياناتك الشخصية وكلمة المرور." />

        {mustChangePassword && <ForcedChangeNotice />}

        <div className="grid gap-4">
          {mustChangePassword ? <>{passwordSection}{profileSection}</> : <>{profileSection}{passwordSection}</>}
        </div>
      </div>
    </AppLayout>
  )
}