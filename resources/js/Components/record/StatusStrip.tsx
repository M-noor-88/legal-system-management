import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { TONE } from '@/Components/dashboard/kit'
import type { ToneKey } from '@/lib/statuses'

export interface StripCell {
  key: string
  icon: ReactNode
  tone: ToneKey
  /** The question — «الجلسة القادمة». */
  label: ReactNode
  /** The answer, set large. */
  value: ReactNode
  sub?: ReactNode
}

/**
 * «Where does this record stand» — three cells under a cover, each answering one
 * of the questions every caller asks. Stacks to one column on a phone.
 */
export function StatusStrip({ label, cells }: { label: string; cells: StripCell[] }) {
  return (
    <section
      aria-label={label}
      className="grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-line bg-line-2 shadow-card min-[900px]:grid-cols-3"
    >
      {cells.map((c) => (
        <div key={c.key} className="flex min-w-0 items-start gap-3 bg-white px-4 py-[13px]">
          <span aria-hidden="true" className={cn('grid size-[34px] shrink-0 place-items-center rounded-[9px] [&>svg]:size-[17px]', TONE[c.tone])}>{c.icon}</span>
          <div className="min-w-0">
            <div className="text-[11.5px] font-bold text-muted">{c.label}</div>
            <div className="text-[14px] font-extrabold leading-[1.4] text-navy-900">{c.value}</div>
            {c.sub && <div className="mt-0.5 text-[12px] text-subtle">{c.sub}</div>}
          </div>
        </div>
      ))}
    </section>
  )
}
