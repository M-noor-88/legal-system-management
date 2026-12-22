import { useState } from 'react'
import { Link } from '@inertiajs/react'
import type { LucideIcon } from 'lucide-react'
import { Briefcase, CalendarClock, CircleCheck, ClipboardList, Eye, FileCheck, Gavel, Receipt, ShieldCheck, TriangleAlert } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatAmount, formatCount, formatDayLong, lateBy, relativeDays } from '@/lib/format'
import { Card, CardHead, Code, EmptyBlock, Pill, RowAction, TONE } from './kit'
import type { AttentionItem } from './types'

const ICONS: Record<AttentionItem['icon'], LucideIcon> = {
  'gavel': Gavel,
  'receipt': Receipt,
  'clipboard-list': ClipboardList,
  'briefcase': Briefcase,
  'shield-check': ShieldCheck,
  'file-check': FileCheck,
  'calendar-clock': CalendarClock,
}

const GROUPS = [
  { key: 'all', label: 'الكل' },
  { key: 'lit', label: 'التقاضي' },
  { key: 'fin', label: 'المالية' },
  { key: 'adv', label: 'الشركات' },
] as const

type GroupKey = (typeof GROUPS)[number]['key']

/** The «when» pill — relative for what is coming, «منذ…» for what is late. */
function when(item: AttentionItem): string | null {
  if (item.days === null) return null
  switch (item.key) {
    case 'hearings_without_minutes':
    case 'contracts_due':
      return relativeDays(item.days)
    case 'obligations_due':
      return item.days < 0 ? `متأخر ${lateBy(item.days)}` : relativeDays(item.days)
    default:
      return lateBy(item.days)
  }
}

function metaLine(item: AttentionItem): string {
  const parts: string[] = []
  if (item.key === 'hearings_without_minutes' && item.date) {
    parts.push(item.time ? `${formatDayLong(item.date)} · ${item.time}` : formatDayLong(item.date))
  }
  if (typeof item.amount === 'number') parts.push(`${formatAmount(item.amount)} ر.س متبقية`)
  parts.push(...item.meta)
  return parts.join(' · ')
}

/**
 * «بانتظار إجراء» — one row per kind of problem the user can act on, carrying
 * the most urgent record and how many more are behind it. The server decides
 * which kinds a user is asked about; this card only renders them.
 */
export function AttentionCard({ items }: { items: AttentionItem[] }) {
  const [group, setGroup] = useState<GroupKey>('all')

  const counts: Record<GroupKey, number> = {
    all: items.length,
    lit: items.filter((i) => i.group === 'lit').length,
    fin: items.filter((i) => i.group === 'fin').length,
    adv: items.filter((i) => i.group === 'adv').length,
  }
  const tabs = GROUPS.filter((g) => g.key === 'all' || counts[g.key] > 0)
  const active: GroupKey = counts[group] > 0 || group === 'all' ? group : 'all'
  const shown = items.filter((i) => active === 'all' || i.group === active)

  return (
    <Card labelledBy="dash-attention">
      <CardHead
        id="dash-attention"
        tone={items.length ? 'danger' : 'success'}
        icon={items.length ? <TriangleAlert className="size-4" /> : <CircleCheck className="size-4" />}
        title={<span className="flex items-center gap-2">بانتظار إجراء{items.length > 0 && <span dir="ltr" className={cn('rounded-full px-1.5 text-[11.5px] font-extrabold leading-5', TONE.danger)}>{items.length}</span>}</span>}
      />

      {items.length === 0 ? (
        <EmptyBlock icon={<CircleCheck className="size-5" />} title="لا شيء بانتظار إجراء">
          تظهر هنا الجلسات المنقضية دون محضر، والفواتير والمهام المتأخرة، والطلبات غير المُسنَدة، والعقود والالتزامات القريبة.
        </EmptyBlock>
      ) : (
        <>
          {tabs.length > 2 && (
            <div role="tablist" aria-label="تصفية بحسب القسم" className="flex gap-0.5 overflow-x-auto border-b border-line-2 px-3">
              {tabs.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  role="tab"
                  aria-selected={active === t.key}
                  onClick={() => setGroup(t.key)}
                  className={cn(
                    '-mb-px inline-flex h-[38px] items-center gap-1.5 whitespace-nowrap border-b-2 px-2.5 text-[12.5px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-gold-500/70',
                    active === t.key ? 'border-gold-500 font-bold text-navy-900' : 'border-transparent font-semibold text-muted hover:text-navy-800',
                  )}
                >
                  {t.label}
                  <span dir="ltr" className="rounded-full bg-line-2 px-1.5 text-[11px] font-bold leading-[18px] text-ink-2">{counts[t.key]}</span>
                </button>
              ))}
            </div>
          )}

          <ul className="divide-y divide-line-2">
            {shown.map((item) => {
              const Icon = ICONS[item.icon] ?? TriangleAlert
              const pill = when(item)
              const meta = metaLine(item)
              return (
                <li key={item.key} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-2 px-4 py-3 sm:grid-cols-[auto_minmax(0,1fr)_auto]">
                  <span aria-hidden="true" className={cn('grid size-[34px] place-items-center rounded-[9px]', TONE[item.tone])}>
                    <Icon className="size-[17px]" />
                  </span>
                  <div className="min-w-0">
                    <div className={cn('text-[11.5px] font-bold', item.tone === 'danger' ? 'text-danger' : 'text-warning')}>
                      {item.kind}
                      {item.count > 1 && (
                        item.moreHref
                          ? <Link href={item.moreHref} className="ms-1.5 font-semibold text-muted underline-offset-2 hover:text-navy-800 hover:underline"><span dir="ltr">+{formatCount(item.count - 1)}</span> أخرى</Link>
                          : <span className="ms-1.5 font-semibold text-muted"><span dir="ltr">+{formatCount(item.count - 1)}</span> أخرى</span>
                      )}
                    </div>
                    <div className="flex min-w-0 items-center gap-1.5 text-[13.5px] font-semibold text-ink">
                      {item.code && <Code>{item.code}</Code>}
                      <Link href={item.href} className="truncate rounded underline-offset-[3px] hover:text-navy-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-500/70">
                        {item.title}
                      </Link>
                    </div>
                    {meta && <div className="truncate text-[12px] text-subtle">{meta}</div>}
                  </div>
                  <div className="col-start-2 flex items-center gap-2 sm:col-start-auto">
                    {pill && <Pill tone={item.tone}>{pill}</Pill>}
                    <RowAction href={item.action.href}>{item.action.label}</RowAction>
                  </div>
                </li>
              )
            })}
          </ul>

          <p className="flex items-center gap-1.5 border-t border-line-2 px-4 py-2.5 text-[12px] text-subtle">
            <Eye className="size-3.5" aria-hidden="true" />
            تُعرض البنود التي تملك صلاحية التصرف فيها فقط.
          </p>
        </>
      )}
    </Card>
  )
}
