import { Head } from '@inertiajs/react'
import { Pencil } from 'lucide-react'
import AppLayout from '@/Layouts/AppLayout'
import { PageHead } from '@/Components/list/PageHead'
import { ClientForm } from '@/Components/domain/ClientForm'
import type { Client } from '@/types/models'
import type { PageProps } from '@/types/inertia'

interface Props extends PageProps {
  client: Client
  cities: { value: string; name: string }[]
}

export default function ClientEdit({ client, cities }: Props) {
  const company = client.type === 'company'
  const shown = company && client.company_name ? client.company_name : client.name

  return (
    <AppLayout title="تعديل بيانات العميل">
      <Head title={`تعديل — ${shown}`} />

      <div className="px-4 pb-12 pt-4 sm:px-6 sm:pb-14 sm:pt-[22px]">
        <PageHead icon={<Pencil />} title="تعديل بيانات العميل" sub={`تحديث بيانات «${shown}»`} />

        <ClientForm
          mode="edit"
          cities={cities}
          action={`/clients/${client.id}`}
          cancelHref={`/clients/${client.id}`}
          initial={{
            type:              company ? 'company' : 'individual',
            name:              client.name ?? '',
            national_id:       client.national_id ?? '',
            company_name:      client.company_name ?? '',
            commercial_reg:    client.commercial_reg ?? '',
            tax_number:        client.tax_number ?? '',
            authorized_person: client.authorized_person ?? '',
            phone:             client.phone ?? '',
            email:             client.email ?? '',
            city:              client.city ?? '',
            status:            client.status ?? 'active',
            portal_active:     client.portal_active ?? false,
            portal_password:   '',
            portal_password_confirmation: '',
            notes:             client.notes ?? '',
          }}
        />
      </div>
    </AppLayout>
  )
}
