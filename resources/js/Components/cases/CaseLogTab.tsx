import type { ReactNode } from 'react'
import { Archive, Flag, History, Info, Pencil } from 'lucide-react'
import { TONE } from '@/Components/dashboard/kit'
import { ListEmpty } from '@/Components/list/PageHead'
import { caseOutcome, type ToneKey } from '@/lib/statuses'
import { formatInstantLong } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { CaseLogEntry } from '@/types/cases'

const EVENT: Record<string, { label: string; tone: ToneKey; icon: ReactNode }> = {
  created: { label: 'فتح القضية',          tone: 'navy',    icon: <Flag /> },
  updated: { label: 'تعديل بيانات القضية', tone: 'info',    icon: <Pencil /> },
  closed:  { label: 'إغلاق القضية',        tone: 'neutral', icon: <Archive /> },
}

/**
 * «السجل» — the case's audit trail in Arabic. An edit lists the fields it
 * changed by their labels; nobody reads a column name or a raw value here.
 */
export function CaseLogTab({ entries }: { entries: CaseLogEntry[] }) {
  if (entries.length === 0) {
    return <ListEmpty icon={<History />} title="لا أحداث مسجّلة بعد">يُوثَّق هنا فتح القضية وكل تعديل على بياناتها وإغلاقها، مع من قام به ومتى.</ListEmpty>
  }

  return (
    <>
      <ul>
        {entries.map((e) => {
          const ev = EVENT[e.event] ?? { label: 'حدث على القضية', tone: 'neutral' as const, icon: <History /> }
          const outcome = caseOutcome(e.outcome)
          return (
            <li key={e.id} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2.5 border-t border-line-2 px-4 py-2.5 first:border-t-0">
              <span aria-hidden="true" className={cn('grid size-[30px] place-items-center rounded-lg [&>svg]:size-[15px]', TONE[ev.tone])}>{ev.icon}</span>
              <div className="min-w-0">
                <span className="block text-[13px] font-bold text-ink">
                  {ev.label}
                  {outcome && <span className="font-semibold text-muted"> · النتيجة: {outcome.label}</span>}
                </span>
                {e.fields.length > 0 && <span className="block text-[12.5px] text-ink-2">الحقول: {e.fields.join('، ')}</span>}
                <span className="text-[12px] text-subtle">{[e.causer ?? 'النظام', formatInstantLong(e.at)].join(' · ')}</span>
              </div>
            </li>
          )
        })}
      </ul>
      <div className="flex items-center gap-1.5 border-t border-line-2 px-4 py-2.5 text-[12px] text-subtle">
        <Info className="size-3.5" aria-hidden="true" />
        يعرض السجل الأحداث بالعربية مع الحقول التي تغيّرت.
      </div>
    </>
  )
}
