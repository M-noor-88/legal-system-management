import { Head, useForm } from '@inertiajs/react'
import { FileCheck } from 'lucide-react'
import AppLayout from '@/Layouts/AppLayout'
import { PageWrapper } from '@/Components/shared/PageWrapper'
import { Breadcrumb } from '@/Components/shared/Breadcrumb'
import { PageShell, PageHead } from '@/Components/shared/DetailKit'
import {
  ContractForm, type ContractFormData, type ClientOption, type CaseOption,
} from '@/Components/domain/ContractForm'
import type { FeeContract } from '@/types/models'
import type { PageProps } from '@/types/inertia'

interface Props extends PageProps {
  contract: FeeContract
  /** The contract's client — fixed on edit. */
  client:   ClientOption | null
  /** That client's open cases (plus the linked one). */
  cases:    CaseOption[]
}

export default function ContractEdit({ contract, client, cases }: Props) {
  const { data, setData, put, processing, errors } = useForm<ContractFormData>({
    client_id:          contract.client_id,
    case_id:            contract.case_id ?? '',
    type:               contract.type,
    amount:             String(contract.amount),
    tax_inclusive:      contract.tax_inclusive,
    installments_count: contract.installments_count,
    terms:              contract.terms ?? '',
  })

  function submit(e: React.FormEvent) {
    e.preventDefault()
    put(`/finance/contracts/${contract.id}`)
  }

  return (
    <AppLayout>
      <Head title={`تعديل ${contract.contract_number}`} />
      <PageWrapper>
        <PageShell>
          <Breadcrumb
            items={[
              { label: 'الرئيسية', href: '/dashboard' },
              { label: 'العقود', href: '/finance/contracts' },
              { label: contract.contract_number, href: `/finance/contracts/${contract.id}` },
              { label: 'تعديل' },
            ]}
          />

          <PageHead
            icon={<FileCheck className="size-6" />}
            title={`تعديل العقد ${contract.contract_number}`}
            subtitle="يُعاد توليد جدول الدفعات عند الحفظ"
          />

          <ContractForm
            data={data}
            errors={errors}
            processing={processing}
            client={client}
            cases={cases}
            onChange={setData}
            onSubmit={submit}
            submitLabel="حفظ التعديلات"
            lockClient
          />
        </PageShell>
      </PageWrapper>
    </AppLayout>
  )
}
