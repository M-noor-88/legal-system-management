import { Head, useForm } from '@inertiajs/react'
import { CalendarClock, Save } from 'lucide-react'
import AppLayout from '@/Layouts/AppLayout'
import { PageWrapper } from '@/Components/shared/PageWrapper'
import { Breadcrumb } from '@/Components/shared/Breadcrumb'
import { PageShell, PageHead } from '@/Components/shared/DetailKit'
import {
  ObligationForm,
  type ObligationFormData,
  type ClientOption,
  type StaffOption,
  type ContractOption,
  type RecurrenceOption,
} from '@/Components/domain/ObligationForm'
import type { PageProps } from '@/types/inertia'

interface Props extends PageProps {
  clients:     ClientOption[]
  users:       StaffOption[]
  contracts:   ContractOption[]
  recurrences: RecurrenceOption[]
  prefill?:    { client_id: string; advisory_contract_id: string }
}

export default function ObligationCreate({ clients, users, contracts, recurrences, prefill }: Props) {
  const { data, setData, post, processing, errors } = useForm<ObligationFormData>({
    client_id:            prefill?.client_id ?? '',
    advisory_contract_id: prefill?.advisory_contract_id ?? '',
    responsible_user_id:  '',
    title:                '',
    type:                 '',
    due_date:             '',
    reminder_days:        '7',
    recurrence:           'none',
    recurrence_until:     '',
    notes:                '',
  })

  function submit(e: React.FormEvent) {
    e.preventDefault()
    post('/advisory/obligations')
  }

  return (
    <AppLayout>
      <Head title="التزام جديد" />
      <PageWrapper>
        <PageShell>
          <Breadcrumb
            items={[
              { label: 'الرئيسية', href: '/dashboard' },
              { label: 'الالتزامات', href: '/advisory/obligations' },
              { label: 'التزام جديد' },
            ]}
          />
          <PageHead
            icon={<CalendarClock className="size-6" />}
            title="تسجيل التزام"
            subtitle="موعد نظامي على الشركة، يتابعه النظام ويذكّر به قبل استحقاقه"
          />
          <ObligationForm
            data={data}
            errors={errors}
            processing={processing}
            clients={clients}
            users={users}
            contracts={contracts}
            recurrences={recurrences}
            onChange={setData}
            onSubmit={submit}
            submitLabel="تسجيل الالتزام"
            submitIcon={<Save className="size-4" />}
          />
        </PageShell>
      </PageWrapper>
    </AppLayout>
  )
}
