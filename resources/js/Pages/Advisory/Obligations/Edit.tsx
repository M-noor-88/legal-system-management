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
import { calendarInput } from '@/lib/dates'
import type { Obligation } from '@/types/models'
import type { PageProps } from '@/types/inertia'

interface Props extends PageProps {
  obligation:  Obligation
  clients:     ClientOption[]
  users:       StaffOption[]
  contracts:   ContractOption[]
  recurrences: RecurrenceOption[]
}

export default function ObligationEdit({ obligation, clients, users, contracts, recurrences }: Props) {
  const { data, setData, put, processing, errors, isDirty } = useForm<ObligationFormData>({
    client_id:            obligation.client_id,
    advisory_contract_id: obligation.advisory_contract_id ?? '',
    responsible_user_id:  obligation.responsible_user_id ?? '',
    title:                obligation.title,
    type:                 obligation.type,
    // calendarInput, never `new Date()` — a calendar date must not pass through UTC.
    due_date:             calendarInput(obligation.due_date),
    reminder_days:        String(obligation.reminder_days ?? 7),
    recurrence:           obligation.recurrence,
    recurrence_until:     calendarInput(obligation.recurrence_until),
    notes:                obligation.notes ?? '',
  })

  function submit(e: React.FormEvent) {
    e.preventDefault()
    put(`/advisory/obligations/${obligation.id}`)
  }

  return (
    <AppLayout>
      <Head title={`تعديل ${obligation.title}`} />
      <PageWrapper>
        <PageShell>
          <Breadcrumb
            items={[
              { label: 'الرئيسية', href: '/dashboard' },
              { label: 'الالتزامات', href: '/advisory/obligations' },
              { label: 'تعديل' },
            ]}
          />
          <PageHead
            icon={<CalendarClock className="size-6" />}
            title="تعديل الالتزام"
            subtitle="تغيير تاريخ الاستحقاق يعيد تفعيل تذكيره من جديد"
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
            submitLabel="حفظ التعديلات"
            submitIcon={<Save className="size-4" />}
            dirty={isDirty}
          />
        </PageShell>
      </PageWrapper>
    </AppLayout>
  )
}
