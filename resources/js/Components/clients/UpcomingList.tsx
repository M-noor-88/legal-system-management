import { Link } from '@inertiajs/react'
import { Pill } from '@/Components/dashboard/kit'
import { DateLeaf } from '@/Components/record/DateLeaf'
import { useLookup } from '@/lib/lookups'
import { hearingState, invoiceStatus, taskStatus } from '@/lib/statuses'
import { AR_DAYS, formatAmount, formatDayShort, parseYmd } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { UpcomingEntry } from '@/types/clients'

const weekday = (date: string) => {
  const p = parseYmd(date)
  return p ? AR_DAYS[p.weekday] : ''
}

/**
 * «القادم لهذا العميل» — hearings, task deadlines and invoice due dates of the
 * next 30 days, one dated list. The nearest item's leaf is gold.
 */
export function UpcomingList({ items, now }: { items: UpcomingEntry[]; now: string }) {
  const hearingTypes = useLookup('hearing_type')
  const priorities = useLookup('task_priority')

  return (
    <ul>
      {items.map((it, i) => {
        let kind = ''
        let pill = invoiceStatus('')
        let sub = ''
        let title = it.title ?? ''

        if (it.kind === 'hearing') {
          kind = `جلسة ${hearingTypes.label(it.type)} · ${weekday(it.date)}`
          pill = hearingState({ status: 'scheduled', date: it.date, time: it.time }, now)
          sub = [it.code, it.court, it.person].filter(Boolean).join(' · ')
        } else if (it.kind === 'task') {
          kind = `مهمة · ${weekday(it.date)}`
          pill = taskStatus(it.status)
          sub = [it.code, it.person, `أولوية ${priorities.label(it.priority)}`].filter(Boolean).join(' · ')
        } else {
          kind = `فاتورة تستحق · ${weekday(it.date)}`
          pill = invoiceStatus(it.status)
          title = [it.code, it.title].filter(Boolean).join(' — ')
          sub = `${formatAmount(it.amount)} ر.س متبقية · أُصدرت في ${formatDayShort(it.issued)}`
        }

        return (
          <li key={`${it.kind}-${it.id}`} className="grid grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-3 border-t border-line-2 px-4 py-2.5 first:border-t-0">
            <DateLeaf date={it.date} tone={i === 0 ? 'gold' : 'navy'} />
            <div className="min-w-0">
              <div className={cn('text-[11px] font-extrabold', it.kind === 'hearing' ? 'text-navy-700' : i === 0 ? 'text-gold-700' : 'text-subtle')}>
                {kind}{it.kind === 'hearing' && <> <span dir="ltr">{it.time}</span></>}
              </div>
              <Link href={it.href} className="block truncate font-bold text-ink hover:text-navy-700 hover:underline hover:underline-offset-[3px]">{title}</Link>
              <span className="block truncate text-[12px] text-subtle">{sub}</span>
            </div>
            <Pill tone={pill.tone}>{pill.label}</Pill>
          </li>
        )
      })}
    </ul>
  )
}
