import { Head } from '@inertiajs/react'
import { Pencil } from 'lucide-react'
import AppLayout from '@/Layouts/AppLayout'
import { PageHead } from '@/Components/list/PageHead'
import { CaseForm, emptyCase } from '@/Components/domain/CaseForm'
import { calendarInput } from '@/lib/dates'
import type { PageProps } from '@/types/inertia'
import type { ClientOption, CourtOption, LawyerOption } from '@/types/cases'

interface Props extends PageProps {
  case: {
    id: string
    number: string
    client: ClientOption | null
    lawyer_id: string
    court_id: number
    court_division: string | null
    subject: string
    type: string
    client_role: string
    najiz_case_number: string | null
    najiz_url: string | null
    description: string | null
    filed_at: string | null
  }
  courts: CourtOption[]
  divisions: Record<string, string[]>
  lawyers: LawyerOption[]
}

export default function CaseEdit({ case: c, courts, divisions, lawyers }: Props) {
  const title = `تعديل بيانات القضية ${c.number}`

  return (
    <AppLayout title={c.number}>
      <Head title={title} />

      <div className="px-4 pb-12 pt-4 sm:px-6 sm:pb-14 sm:pt-[22px]">
        <PageHead
          icon={<Pencil />}
          title={title}
          sub="العميل ثابت في القضية، والأطراف تُدار من ملفها."
        />

        <CaseForm
          mode="edit"
          number={c.number}
          client={c.client}
          initial={{
            ...emptyCase(c.client?.id ?? ''),
            client_role: c.client_role,
            subject: c.subject,
            type: c.type,
            description: c.description ?? '',
            court_id: String(c.court_id),
            court_division: c.court_division ?? '',
            filed_at: calendarInput(c.filed_at),
            najiz_case_number: c.najiz_case_number ?? '',
            najiz_url: c.najiz_url ?? '',
            lawyer_id: c.lawyer_id,
          }}
          courts={courts}
          divisions={divisions}
          lawyers={lawyers}
          action={`/cases/${c.id}`}
          cancelHref={`/cases/${c.id}`}
        />
      </div>
    </AppLayout>
  )
}
