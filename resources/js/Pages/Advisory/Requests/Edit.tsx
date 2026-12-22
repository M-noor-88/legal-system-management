import { Head, useForm } from '@inertiajs/react'
import { Briefcase, Save } from 'lucide-react'
import AppLayout from '@/Layouts/AppLayout'
import { PageWrapper } from '@/Components/shared/PageWrapper'
import { Breadcrumb } from '@/Components/shared/Breadcrumb'
import { PageShell, PageHead } from '@/Components/shared/DetailKit'
import {
  LegalRequestForm, type ClientOption, type ContractOption, type LegalRequestFormData,
} from '@/Components/domain/LegalRequestForm'
import { calendarInput } from '@/lib/dates'
import type { ClientContact, LegalRequest, User } from '@/types/models'
import type { PageProps } from '@/types/inertia'

interface Props extends PageProps {
  request:   LegalRequest
  clients:   ClientOption[]
  contacts:  Pick<ClientContact, 'id' | 'name' | 'position' | 'is_primary'>[]
  contracts: ContractOption[]
  users:     Pick<User, 'id' | 'name'>[]
}

export default function AdvisoryRequestEdit({ request, clients, contacts, contracts, users }: Props) {
  const { data, setData, put, processing, errors, isDirty } = useForm<LegalRequestFormData>({
    client_id:                request.client_id,
    contact_id:               request.contact_id ?? '',
    type:                     request.type,
    priority:                 request.priority,
    subject:                  request.subject,
    description:              request.description ?? '',
    requesting_department:    request.requesting_department ?? '',
    // Calendar date, already `Y-m-d` on the wire — normalised rather than fed
    // through `new Date(...).toISOString()`, which shifts the day.
    due_date:                 calendarInput(request.due_date),
    expected_days:            request.expected_days ? String(request.expected_days) : '',
    requires_client_approval: request.requires_client_approval,
    // Assignment moves only through the assign endpoint, never a form save —
    // the field stays out of the payload so the state machine keeps one gate.
    assigned_to:              '',
    // Keeps this review attached to the contract it already reviews — posting
    // it back blank would re-register the same document a second time (D-08).
    advisory_contract_id:     request.advisory_contract_id ?? '',
    contract_title:           '',
    contract_counterparty:    '',
  })

  function submit(e: React.FormEvent) {
    e.preventDefault()
    put(`/advisory/requests/${request.id}`)
  }

  return (
    <AppLayout>
      <Head title={`تعديل — ${request.request_number}`} />
      <PageWrapper>
        <PageShell>
          <Breadcrumb
            items={[
              { label: 'الرئيسية', href: '/dashboard' },
              { label: 'الطلبات القانونية', href: '/advisory/requests' },
              { label: request.request_number, href: `/advisory/requests/${request.id}` },
              { label: 'تعديل' },
            ]}
          />

          <PageHead
            icon={<Briefcase className="size-6" />}
            title="تعديل الطلب"
            subtitle={`${request.request_number} — ${request.subject}`}
          />

          <LegalRequestForm
            data={data}
            errors={errors}
            processing={processing}
            clients={clients}
            contacts={contacts}
            contracts={contracts}
            users={users}
            // Reassignment lives on the request page, not here: it is a
            // transition with its own notification, not a field edit.
            canAssign={false}
            // A request belongs to the company it was registered for; the
            // server refuses a different client_id, so the select is locked.
            clientLocked
            // Once the company has been asked, the flag is fixed (server-enforced).
            approvalLocked={request.status === 'pending_client'}
            dirty={isDirty}
            onChange={setData}
            onSubmit={submit}
            submitLabel="حفظ التعديلات"
            submitIcon={<Save className="size-4" />}
          />
        </PageShell>
      </PageWrapper>
    </AppLayout>
  )
}
