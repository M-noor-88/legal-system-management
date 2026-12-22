import { Head, useForm } from '@inertiajs/react'
import { Briefcase, Save } from 'lucide-react'
import AppLayout from '@/Layouts/AppLayout'
import { PageWrapper } from '@/Components/shared/PageWrapper'
import { Breadcrumb } from '@/Components/shared/Breadcrumb'
import { PageShell, PageHead } from '@/Components/shared/DetailKit'
import {
  LegalRequestForm, type ClientOption, type ContractOption, type LegalRequestFormData,
} from '@/Components/domain/LegalRequestForm'
import type { ClientContact, User } from '@/types/models'
import type { PageProps } from '@/types/inertia'

interface Props extends PageProps {
  clients:   ClientOption[]
  contacts:  Pick<ClientContact, 'id' | 'name' | 'position' | 'is_primary'>[]
  /** Contracts of the selected company — offered only for a review (D-08). */
  contracts: ContractOption[]
  users:     Pick<User, 'id' | 'name'>[]
  canAssign: boolean
  /**
   * What a deep link asked for, after the server re-derived every value —
   * `type` is checked against the live lookup group and the contract is dropped
   * unless it belongs to `client_id`. Blank strings, never undefined keys, so
   * the form below stays a plain controlled form.
   */
  prefill?:  { client_id: string; type: string; advisory_contract_id: string }
}

export default function AdvisoryRequestCreate({ clients, contacts, contracts, users, canAssign, prefill }: Props) {
  const { data, setData, post, processing, errors } = useForm<LegalRequestFormData>({
    client_id:                prefill?.client_id ?? '',
    contact_id:               '',
    // «طلب مراجعة» on a contract's page arrives here with the type already
    // chosen, so the contract field it governs is visible on first paint.
    type:                     prefill?.type ?? '',
    priority:                 'medium',
    subject:                  '',
    description:              '',
    requesting_department:    '',
    due_date:                 '',
    expected_days:            '',
    requires_client_approval: false,
    assigned_to:              '',
    // D-08 — either an existing contract, or a description of a new one. Blank
    // is fine: the service registers one from the subject either way.
    advisory_contract_id:     prefill?.advisory_contract_id ?? '',
    contract_title:           '',
    contract_counterparty:    '',
  })

  function submit(e: React.FormEvent) {
    e.preventDefault()
    post('/advisory/requests')
  }

  return (
    <AppLayout>
      <Head title="طلب قانوني جديد" />
      <PageWrapper>
        <PageShell>
          <Breadcrumb
            items={[
              { label: 'الرئيسية', href: '/dashboard' },
              { label: 'الطلبات القانونية', href: '/advisory/requests' },
              { label: 'طلب جديد' },
            ]}
          />

          <PageHead
            icon={<Briefcase className="size-6" />}
            title="تسجيل طلب قانوني"
            subtitle="يُولَّد رقم الطلب تلقائياً ويبدأ بحالة «جديد» حتى يُسنَد لمستشار"
          />

          <LegalRequestForm
            data={data}
            errors={errors}
            processing={processing}
            clients={clients}
            contacts={contacts}
            contracts={contracts}
            users={users}
            canAssign={canAssign}
            onChange={setData}
            onSubmit={submit}
            submitLabel="تسجيل الطلب"
            submitIcon={<Save className="size-4" />}
          />
        </PageShell>
      </PageWrapper>
    </AppLayout>
  )
}
