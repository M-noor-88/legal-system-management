import { Head } from '@inertiajs/react'
import { CalendarPlus } from 'lucide-react'
import AppLayout from '@/Layouts/AppLayout'
import { PageHead } from '@/Components/list/PageHead'
import { HearingForm, emptyHearing } from '@/Components/domain/HearingForm'
import type { PageProps } from '@/types/inertia'
import type { CourtOption } from '@/types/cases'
import type { DayLoadItem, HearingCaseOption } from '@/types/hearings'

interface Props extends PageProps {
  /** Open cases within the viewer's reach (SEC-12). */
  cases: HearingCaseOption[]
  courts: CourtOption[]
  lawyers: { id: string; name: string }[]
  /** `?case_id=` from a case file — honoured only when the case is in `cases`, with its lawyer. */
  prefill?: { case_id: string; lawyer_id?: string }
  /** Optional — present only after the form asks for the lawyer's day. */
  dayLoad?: DayLoadItem[] | null
}

export default function HearingCreate({ cases, courts, lawyers, prefill, dayLoad }: Props) {
  const chosen = cases.find((c) => c.id === prefill?.case_id) ?? null

  return (
    <AppLayout title="جدولة جلسة">
      <Head title="جدولة جلسة" />

      <div className="px-4 pb-12 pt-4 sm:px-6 sm:pb-14 sm:pt-[22px]">
        <PageHead
          icon={<CalendarPlus />}
          title="جدولة جلسة"
          sub="اختر القضية فتُعبّأ المحكمة والدائرة والمحامي منها — كلها قابلة للتغيير."
        />

        <HearingForm
          mode="create"
          initial={emptyHearing(chosen, lawyers.map((l) => l.id))}
          cases={cases}
          courts={courts}
          lawyers={lawyers}
          dayLoad={dayLoad}
          action="/hearings"
          cancelHref={chosen ? `/cases/${chosen.id}` : '/hearings'}
        />
      </div>
    </AppLayout>
  )
}
