import { useState } from 'react'
import { Link, router } from '@inertiajs/react'
import { ChevronLeft, FolderOpen, Plus } from 'lucide-react'
import { Initial, Pill } from '@/Components/dashboard/kit'
import { Segmented } from '@/Components/form/Segmented'
import { ListEmpty } from '@/Components/list/PageHead'
import {
  LIST_TABLE, LIST_TBODY, LIST_TD, LIST_TD_DANGER, LIST_TD_MAIN, LIST_TH, LIST_THEAD, LIST_TR, LIST_TR_DANGER,
} from '@/Components/list/tableStyles'
import { PartiesLine } from '@/Components/record/PartiesLine'
import { btn, TEXT_LINK } from '@/Components/ui/buttonStyles'
import { caseOutcome, caseStatus } from '@/lib/statuses'
import { formatDayShort, formatWeekdayDay, relativeDays } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { CaseListRow } from '@/types/clients'

type Lens = 'all' | 'open' | 'closed'

/** Every case of the client the viewer may see, open first, with a lens. */
export function ClientCasesTab({ rows, clientId, clientName, canOpenList, canCreate }: {
  rows: CaseListRow[]
  clientId: string
  clientName: string
  canOpenList: boolean
  canCreate: boolean
}) {
  const [lens, setLens] = useState<Lens>('all')
  const open = rows.filter((r) => r.open).length
  const shown = rows.filter((r) => lens === 'all' || (lens === 'open') === r.open)

  if (rows.length === 0) {
    return (
      <ListEmpty
        icon={<FolderOpen />}
        title="لا قضايا لهذا العميل"
        actions={canCreate && (
          <Link href={`/cases/create?client_id=${clientId}`} className={btn('primary', 'sm')}>
            <Plus aria-hidden="true" />قضية جديدة لهذا العميل
          </Link>
        )}
      >
        تظهر هنا قضايا العميل التي تملك صلاحية رؤيتها، النشطة أولاً.
      </ListEmpty>
    )
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 border-b border-line-2 p-3">
        <Segmented<Lens>
          label="حالة القضية"
          size="sm"
          value={lens}
          onChange={setLens}
          options={[
            { value: 'all', label: `الكل ${rows.length}` },
            { value: 'open', label: `النشطة ${open}` },
            { value: 'closed', label: `المغلقة ${rows.length - open}` },
          ]}
        />
        {canOpenList && (
          // «الكل»: the list opens on active cases, while this tab lists every one.
          <Link href={`/cases?client_id=${clientId}&status=all`} className={cn(TEXT_LINK, 'ms-auto')}>
            فتح في قائمة القضايا (مصفّاة بالعميل)
            <ChevronLeft className="size-3.5" aria-hidden="true" />
          </Link>
        )}
      </div>

      {shown.length === 0 ? (
        <p className="px-4 py-6 text-center text-[12.5px] text-subtle">لا قضايا في هذا التصنيف.</p>
      ) : (
        <div className="overflow-x-auto max-[760px]:overflow-visible">
          <table className={LIST_TABLE}>
            <thead className={LIST_THEAD}>
              <tr>
                <th scope="col" className={LIST_TH}>القضية</th>
                <th scope="col" className={LIST_TH}>المحكمة</th>
                <th scope="col" className={LIST_TH}>المحامي</th>
                <th scope="col" className={LIST_TH}>الجلسة القادمة</th>
                <th scope="col" className={LIST_TH}>الحالة</th>
              </tr>
            </thead>
            <tbody className={LIST_TBODY}>
              {shown.map((r) => {
                const late = r.open && r.missed !== null
                const td = cn(LIST_TD, late && LIST_TD_DANGER)
                const status = caseStatus(r.status)
                const outcome = caseOutcome(r.outcome)
                return (
                  <tr key={r.id} onClick={() => router.visit(`/cases/${r.id}`)} className={cn(LIST_TR, late && LIST_TR_DANGER)}>
                    <td data-l="القضية" className={cn(td, LIST_TD_MAIN)}>
                      <div className="flex min-w-0 items-center gap-1.5">
                        <Link href={`/cases/${r.id}`} onClick={(e) => e.stopPropagation()} dir="ltr" className="inline-block shrink-0 whitespace-nowrap rounded-[5px] border border-line bg-navy-25 px-1.5 font-mono text-[11.5px] font-semibold leading-[18px] text-navy-800 hover:border-gold-500 hover:bg-gold-50 hover:text-gold-700">{r.number}</Link>
                        <Link href={`/cases/${r.id}`} onClick={(e) => e.stopPropagation()} className="truncate font-bold text-ink hover:text-navy-700 hover:underline hover:underline-offset-[3px]">{r.subject}</Link>
                      </div>
                      <PartiesLine className="mt-0.5" ours={clientName} clientRole={r.client_role} parties={r.parties} />
                    </td>
                    <td data-l="المحكمة" className={cn(td, 'whitespace-nowrap')}>
                      {r.court ?? '—'}
                      {r.division && <span className="block text-[12px] text-subtle">{r.division}</span>}
                    </td>
                    <td data-l="المحامي" className={td}>
                      {r.lawyer ? <span className="inline-flex items-center gap-[7px] whitespace-nowrap"><Initial name={r.lawyer} />{r.lawyer}</span> : <span className="text-subtle">—</span>}
                    </td>
                    <td data-l="الجلسة القادمة" className={td}>
                      <div className="flex flex-col whitespace-nowrap leading-[1.35]">
                        {r.open && r.missed ? (
                          <>
                            <span className="font-bold text-danger">بانتظار محضر {formatDayShort(r.missed.date)}</span>
                            <span className="text-[11.5px] font-bold text-subtle">
                              {r.next ? <>التالية {formatWeekdayDay(r.next.date)}</> : 'لا جلسة قادمة بعد'}
                            </span>
                          </>
                        ) : r.next ? (
                          <>
                            <span className="font-bold text-ink">{formatWeekdayDay(r.next.date)}</span>
                            <span className="text-[11.5px] font-bold text-subtle">{relativeDays(r.next.days)} · <span dir="ltr">{r.next.time}</span></span>
                          </>
                        ) : (
                          <span className="text-subtle">{r.open ? 'لم تُجدول بعد' : '—'}</span>
                        )}
                      </div>
                    </td>
                    <td data-l="الحالة" className={td}>
                      <div className="flex flex-col items-start gap-1">
                        <Pill tone={status.tone}>{status.label}</Pill>
                        {outcome && <span className="text-[11.5px] font-bold text-subtle">{outcome.label}</span>}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
