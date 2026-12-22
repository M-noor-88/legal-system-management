import { Head } from '@inertiajs/react'
import { Pencil } from 'lucide-react'
import AppLayout from '@/Layouts/AppLayout'
import { PageHead } from '@/Components/list/PageHead'
import { HearingForm } from '@/Components/domain/HearingForm'
import { formatDayLong, formatDayShort } from '@/lib/format'
import type { PageProps } from '@/types/inertia'
import type { CourtOption } from '@/types/cases'
import type { DayLoadItem, HearingCaseOption } from '@/types/hearings'

interface Props extends PageProps {
  hearing: {
    id: string
    lawyer_id: string
    court_id: number
    court_division: string | null
    type: string
    /** `YYYY-MM-DD` and `HH:mm`, office time — never an ISO instant (DATA-01). */
    date: string
    time: string
    reminder_days: number
    notes: string | null
    status: string
  }
  case: HearingCaseOption | null
  courts: CourtOption[]
  lawyers: { id: string; name: string }[]
  dayLoad?: DayLoadItem[] | null
}

export default function HearingEdit({ hearing: h, case: c, courts, lawyers, dayLoad }: Props) {
  // A sitting already held, or whose date has passed, keeps its date without
  // the «not before today» floor — the server judges only a date that MOVES.
  const now = new Date()
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  const heldOrPast = h.status === 'completed' || h.date < today

  return (
    <AppLayout title={c ? `جلسة ${c.number} · ${formatDayShort(h.date)}` : 'تعديل الجلسة'}>
      <Head title="تعديل الجلسة" />

      <div className="px-4 pb-12 pt-4 sm:px-6 sm:pb-14 sm:pt-[22px]">
        <PageHead
          icon={<Pencil />}
          title={`تعديل جلسة ${formatDayLong(h.date)}`}
          sub="النموذج نفسه المستخدم في الجدولة؛ القضية ثابتة في الجلسة."
        />

        <HearingForm
          mode="edit"
          fixedCase={c}
          initial={{
            case_id: c?.id ?? '',
            lawyer_id: h.lawyer_id,
            court_id: String(h.court_id),
            court_division: h.court_division ?? '',
            type: h.type,
            date: h.date,
            time: h.time,
            reminder_days: h.reminder_days,
            notes: h.notes ?? '',
          }}
          courts={courts}
          lawyers={lawyers}
          dayLoad={dayLoad}
          action={`/hearings/${h.id}`}
          cancelHref={`/hearings/${h.id}`}
          heldOrPast={heldOrPast}
        />
      </div>
    </AppLayout>
  )
}
