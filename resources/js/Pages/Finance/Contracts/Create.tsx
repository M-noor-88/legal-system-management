import { useState } from 'react'
import { Head, router, useForm } from '@inertiajs/react'
import { FileCheck } from 'lucide-react'
import AppLayout from '@/Layouts/AppLayout'
import { PageWrapper } from '@/Components/shared/PageWrapper'
import { Breadcrumb } from '@/Components/shared/Breadcrumb'
import { PageShell, PageHead } from '@/Components/shared/DetailKit'
import {
  ContractForm, type ContractFormData, type ClientOption, type CaseOption,
} from '@/Components/domain/ContractForm'
import type { PageProps } from '@/types/inertia'

interface Props extends PageProps {
  /** Pre-selected by `?client_id=` (the client file's «عقد أتعاب جديد»), else null. */
  client: ClientOption | null
  /** That client's open cases — empty until a client is chosen. */
  cases:  CaseOption[]
}

export default function ContractCreate({ client: initialClient, cases }: Props) {
  const [client, setClient] = useState<ClientOption | null>(initialClient)

  const { data, setData, post, processing, errors } = useForm<ContractFormData>({
    client_id:          initialClient?.id ?? '',
    case_id:            '',
    type:               'fixed',
    amount:             '',
    tax_inclusive:      false,
    installments_count: 3,
    terms:              '',
  })

  // Picking a client asks the server for THAT client's open cases only.
  function pickClient(picked: ClientOption | null) {
    setClient(picked)
    setData((d) => ({ ...d, client_id: picked?.id ?? '', case_id: '' }))
    router.reload({
      only: ['cases'],
      data: picked ? { client_id: picked.id } : {},
    })
  }

  function submit(e: React.FormEvent) {
    e.preventDefault()
    post('/finance/contracts')
  }

  return (
    <AppLayout>
      <Head title="عقد أتعاب جديد" />
      <PageWrapper>
        <PageShell>
          <Breadcrumb
            items={[
              { label: 'الرئيسية', href: '/dashboard' },
              { label: 'العقود', href: '/finance/contracts' },
              { label: 'عقد أتعاب جديد' },
            ]}
          />

          <PageHead
            icon={<FileCheck className="size-6" />}
            title="إنشاء عقد أتعاب"
            subtitle="حدّد قيمة الأتعاب وعدد الدفعات — يُولَّد جدول الدفعات والضريبة تلقائياً"
          />

          <ContractForm
            data={data}
            errors={errors}
            processing={processing}
            client={client}
            cases={client ? cases : []}
            onChange={setData}
            onClientPick={pickClient}
            onSubmit={submit}
            submitLabel="حفظ العقد"
          />
        </PageShell>
      </PageWrapper>
    </AppLayout>
  )
}
