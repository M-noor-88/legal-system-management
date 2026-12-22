import { Head } from '@inertiajs/react'
import { UserPlus } from 'lucide-react'
import AppLayout from '@/Layouts/AppLayout'
import { PageHead } from '@/Components/list/PageHead'
import { ClientForm, type ClientFormData } from '@/Components/domain/ClientForm'
import type { PageProps } from '@/types/inertia'

interface Props extends PageProps {
  cities: { value: string; name: string }[]
  /** «حفظ وفتح قضية له» is offered only to a user who may open a case. */
  canOpenCase?: boolean
}

const EMPTY: ClientFormData = {
  // A company is the commoner first client of a firm's litigation desk.
  type:              'company',
  name:              '',
  national_id:       '',
  company_name:      '',
  commercial_reg:    '',
  tax_number:        '',
  authorized_person: '',
  phone:             '',
  email:             '',
  city:              '',
  status:            'active',
  portal_active:     false,
  portal_password:   '',
  portal_password_confirmation: '',
  notes:             '',
}

export default function ClientCreate({ cities, canOpenCase = false }: Props) {
  return (
    <AppLayout title="عميل جديد">
      <Head title="عميل جديد" />

      <div className="px-4 pb-12 pt-4 sm:px-6 sm:pb-14 sm:pt-[22px]">
        <PageHead
          icon={<UserPlus />}
          title="عميل جديد"
          sub="سجّل بيانات العميل مرة واحدة — تُستخدم في القضايا والفواتير الضريبية والبوابة."
        />

        <ClientForm
          mode="create"
          initial={EMPTY}
          cities={cities}
          action="/clients"
          cancelHref="/clients"
          canOpenCase={canOpenCase}
        />
      </div>
    </AppLayout>
  )
}
