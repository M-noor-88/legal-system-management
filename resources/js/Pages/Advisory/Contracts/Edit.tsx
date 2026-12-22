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
import { calendarInput } from '@/lib/dates'
import type { AdvisoryContract, AdvisoryContractFile } from '@/types/models'
import type { PageProps } from '@/types/inertia'

interface Props extends PageProps {
  contract:     AdvisoryContract
  clients:      ClientOption[]
  stageOptions: StageOption[]
  users:        StaffOption[]
  maxKb:        number
  file:         AdvisoryContractFile | null
  hasRenewalObligation: boolean
}

export default function AdvisoryContractEdit({
  contract, clients, stageOptions, users, maxKb, file, hasRenewalObligation,
}: Props) {
  const { data, setData, post, transform, processing, errors, isDirty } = useForm<AdvisoryContractFormData>({
    client_id:     contract.client_id,
    title:         contract.title,
    type:          contract.type ?? '',
    counterparty:  contract.counterparty ?? '',
    // The stored stage, ALWAYS — including a computed one. Posting a computed
    // stage back means "unchanged" to the server; substituting «مسوّدة» here
    // used to erase «قيد المراجعة» on every edit of an unrelated field.
    stage:         contract.stage,
    // calendarInput, never `new Date().toISOString()` — a calendar date must not
    // be routed through UTC on its way into the input.
    start_date:    calendarInput(contract.start_date),
    end_date:      calendarInput(contract.end_date),
    renewal_date:  calendarInput(contract.renewal_date),
    reminder_days: String(contract.reminder_days ?? 30),
    notes:         contract.notes ?? '',
    file:          null,
    create_renewal_obligation: false,
    renewal_responsible_id:    '',
  })

  function submit(e: React.FormEvent) {
    e.preventDefault()

    // The spoof goes in the PAYLOAD, never in the visit options. router.post()
    // builds its visit as `{ ...options, method: 'post' }` — the literal comes
    // AFTER the spread, so a `method: 'put'` passed as an option is silently
    // overwritten and the request lands as a real POST on a URI that only
    // answers PUT|PATCH: 405, with nothing reaching the controller.
    //
    // And put() is not an alternative: this form carries a file, multipart is
    // required, and PHP does not populate $_FILES on a real PUT. `_method` in
    // the body is what Laravel reads. Same pattern as Settings/Index.
    transform((d) => ({ ...d, _method: 'put' }))

    post(`/advisory/contracts/${contract.id}`, { forceFormData: true })
  }

  return (
    <AppLayout>
      <Head title={`تعديل ${contract.contract_number}`} />
      <PageWrapper>
        <PageShell>
          <Breadcrumb
            items={[
              { label: 'الرئيسية', href: '/dashboard' },
              { label: 'عقود الشركات', href: '/advisory/contracts' },
              { label: contract.contract_number, href: `/advisory/contracts/${contract.id}` },
              { label: 'تعديل' },
            ]}
          />
          <PageHead
            icon={<FileCheck className="size-6" />}
            title={`تعديل العقد ${contract.contract_number}`}
            subtitle="أكمل تصنيف العقد وتواريخه — وهي البيانات التي لا تعرفها الشركة عند إرساله للمراجعة"
          />
          <AdvisoryContractForm
            data={data}
            errors={errors}
            processing={processing}
            clients={clients}
            users={users}
            stageOptions={stageOptions}
            maxKb={maxKb}
            currentStage={contract.stage}
            lockClient
            hasRenewalObligation={hasRenewalObligation}
            existingFile={file}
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
