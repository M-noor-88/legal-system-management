import { Head } from '@inertiajs/react'
import { UserRound } from 'lucide-react'
import PortalLayout from '@/Layouts/PortalLayout'
import { PageHead } from '@/Components/list/PageHead'
import { FormSection } from '@/Components/form/FormSection'
import { PasswordChangeForm } from '@/Components/account/PasswordChangeForm'
import { ForcedChangeNotice } from '@/Components/account/ForcedChangeNotice'
import { ReadOnlyField } from '@/Components/account/ReadOnlyField'

interface Props {
  account: {
    name: string
    company_name: string | null
    email: string
    phone: string | null
  }
  /** A portal password the office set — the portal opens once it is replaced. */
  mustChangePassword: boolean
}

/**
 * «حسابي» in the portal. The name, e-mail and phone are the office's file on
 * the client — what invoices are issued to — so they are shown, and only the
 * password is the client's to change here.
 */
export default function PortalAccountShow({ account, mustChangePassword }: Props) {
  return (
    <PortalLayout title="حسابي">
      <Head title="حسابي" />

      <div className="mx-auto max-w-4xl">
        <PageHead icon={<UserRound />} title="حسابي" sub="بيانات حسابك في البوابة، وكلمة المرور." />

        {mustChangePassword && <ForcedChangeNotice />}

        <div className="grid gap-4">
          <PasswordChangeForm n={1} action="/portal/account/password" idPrefix="pacc" />

          <FormSection n={2} id="pacc-profile-h" title="بياناتي لدى المكتب" description="لتعديل أيٍّ منها تواصل مع المكتب.">
            <div className="grid grid-cols-1 gap-x-4 gap-y-3.5 min-[700px]:grid-cols-2">
              {account.company_name && <ReadOnlyField label="الشركة" value={account.company_name} />}
              {/* For a company, `name` is the person the office deals with there. */}
              <ReadOnlyField label={account.company_name ? 'اسم المسؤول لدى الشركة' : 'الاسم'} value={account.name} />
              <ReadOnlyField label="البريد الإلكتروني" ltr value={account.email} />
              {account.phone && <ReadOnlyField label="رقم الجوال" ltr value={account.phone} />}
            </div>
          </FormSection>
        </div>
      </div>
    </PortalLayout>
  )
}
