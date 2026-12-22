import { Head, useForm } from '@inertiajs/react'
import { FileCheck, Save } from 'lucide-react'
import AppLayout from '@/Layouts/AppLayout'
import { PageWrapper } from '@/Components/shared/PageWrapper'
import { Breadcrumb } from '@/Components/shared/Breadcrumb'
import { PageShell, PageHead } from '@/Components/shared/DetailKit'
import {
  AdvisoryContractForm,
  type AdvisoryContractFormData,
  type ClientOption,
  type StaffOption,
  type StageOption,
} from '@/Components/domain/AdvisoryContractForm'
import type { PageProps } from '@/types/inertia'

interface Props extends PageProps {
  clients:      ClientOption[]
  stageOptions: StageOption[]
  users:        StaffOption[]
  maxKb:        number
  prefill?:     { client_id: string }
}

export default function AdvisoryContractCreate({ clients, stageOptions, users, maxKb, prefill }: Props) {
  const { data, setData, post, processing, errors } = useForm<AdvisoryContractFormData>({
    client_id:     prefill?.client_id ?? '',
    title:         '',
    type:          '',
    counterparty:  '',
    stage:         'draft',
    start_date:    '',
    end_date:      '',
    renewal_date:  '',
    reminder_days: '30',
    notes:         '',
    file:          null,
    // Pre-ticked: the suggestion only appears once a renewal date exists, and at
    // that point tracking it is what the office almost always wants (D-08 §5).
    create_renewal_obligation: true,
    renewal_responsible_id:    '',
  })

  function submit(e: React.FormEvent) {
    e.preventDefault()
    post('/advisory/contracts', { forceFormData: true })
  }

  return (
    <AppLayout>
      <Head title="تسجيل عقد شركة" />
      <PageWrapper>
        <PageShell>
          <Breadcrumb
            items={[
              { label: 'الرئيسية', href: '/dashboard' },
              { label: 'عقود الشركات', href: '/advisory/contracts' },
              { label: 'عقد جديد' },
            ]}
          />
          <PageHead
            icon={<FileCheck className="size-6" />}
            title="تسجيل عقد شركة"
            subtitle="يُولَّد رقم العقد تلقائياً، ويبدأ بمرحلة «مسوّدة» حتى يؤكد المكتب توقيعه"
          />
          <AdvisoryContractForm
            data={data}
            errors={errors}
            processing={processing}
            clients={clients}
            users={users}
            stageOptions={stageOptions}
            maxKb={maxKb}
            onChange={setData}
            onSubmit={submit}
            submitLabel="تسجيل العقد"
            submitIcon={<Save className="size-4" />}
          />
        </PageShell>
      </PageWrapper>
    </AppLayout>
  )
}
