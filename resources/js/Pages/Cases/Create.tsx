import { Head } from '@inertiajs/react'
import { Scale } from 'lucide-react'
import AppLayout from '@/Layouts/AppLayout'
import { PageHead } from '@/Components/list/PageHead'
import { CaseForm, emptyCase } from '@/Components/domain/CaseForm'
import type { PageProps } from '@/types/inertia'
import type { ClientOption, CourtOption, LawyerOption } from '@/types/cases'

interface Props extends PageProps {
  clients: ClientOption[]
  courts: CourtOption[]
  divisions: Record<string, string[]>
  lawyers: LawyerOption[]
  /** `?client_id=` from the client file — honoured only when that client exists (LIT-04). */
  prefill?: { client_id: string }
  can?: { createClient: boolean; scheduleHearing: boolean }
}

export default function CaseCreate({ clients, courts, divisions, lawyers, prefill, can }: Props) {
  return (
    <AppLayout title="قضية جديدة">
      <Head title="قضية جديدة" />

      <div className="px-4 pb-12 pt-4 sm:px-6 sm:pb-14 sm:pt-[22px]">
        <PageHead
          icon={<Scale />}
          title="فتح قضية جديدة"
          sub="يُخصَّص رقم القضية عند الحفظ، ويُضاف الموكّل طرفاً فيها تلقائياً."
        />

        <CaseForm
          mode="create"
          initial={emptyCase(prefill?.client_id ?? '')}
          clients={clients}
          courts={courts}
          divisions={divisions}
          lawyers={lawyers}
          action="/cases"
          cancelHref="/cases"
          canCreateClient={can?.createClient ?? false}
          canScheduleHearing={can?.scheduleHearing ?? false}
        />
      </div>
    </AppLayout>
  )
}
