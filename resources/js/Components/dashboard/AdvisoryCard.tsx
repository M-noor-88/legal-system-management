import { Link } from '@inertiajs/react'
import { Briefcase, Building2, CalendarClock, FileCheck, Hourglass } from 'lucide-react'
import { cn } from '@/lib/utils'
import { usePermissions } from '@/lib/permissions'
import { formatCount, lateBy, relativeDays } from '@/lib/format'
import { Card, CardHead, EmptyBlock, MoreLink, Pill, TONE } from './kit'
import type { Advisory } from './types'

const PIPELINE = [
  { key: 'new',            label: 'جديد',               color: '#94a0b4' },
  { key: 'in_progress',    label: 'قيد التنفيذ',        color: '#27406f' },
  { key: 'under_review',   label: 'بانتظار الاعتماد',   color: '#c9a227' },
  { key: 'pending_client', label: 'بانتظار الشركة',     color: '#6f9bd1' },
] as const

/** «الإدارة القانونية للشركات» — open requests by stage, and what falls due next. */
export function AdvisoryCard({ advisory }: { advisory: Advisory }) {
  const { can } = usePermissions()
  const p = advisory.pipeline
  const open = p ? PIPELINE.reduce((n, s) => n + p[s.key], 0) : 0

  const minis = [
    advisory.unassigned !== null && {
      key: 'unassigned', label: 'دون إسناد', value: advisory.unassigned, warn: advisory.unassigned > 0,
      href: can('advisory.requests.viewAny') ? '/advisory/requests?unassigned=1' : null,
    },
    advisory.obligations30 !== null && {
      key: 'obligations', label: 'التزامات خلال 30 يوماً', value: advisory.obligations30, warn: false,
      href: can('advisory.obligations.viewAny') ? '/advisory/obligations' : null,
    },
    advisory.contracts60 !== null && {
      key: 'contracts', label: 'عقود تنتهي خلال 60 يوماً', value: advisory.contracts60, warn: false,
      href: can('advisory.contracts.viewAny') ? '/advisory/contracts?window=60' : null,
    },
  ].filter(Boolean) as { key: string; label: string; value: number; warn: boolean; href: string | null }[]

  const empty = open === 0 && advisory.upcoming.length === 0 && minis.every((m) => m.value === 0)

  return (
    <Card labelledBy="dash-advisory">
      <CardHead id="dash-advisory" tone="gold" icon={<Building2 className="size-4" />} title="الإدارة القانونية للشركات">
        {can('advisory.requests.viewAny') && <MoreLink href="/advisory/requests">الطلبات</MoreLink>}
      </CardHead>

      {empty ? (
        <EmptyBlock
          icon={<Briefcase className="size-5" />}
          title="لا طلبات مفتوحة ولا استحقاقات قريبة"
          action={can('advisory.requests.create') ? { label: 'تسجيل طلب', href: '/advisory/requests/create' } : null}
        >
          تظهر هنا مراحل الطلبات القانونية والالتزامات والعقود القريبة من الانتهاء.
        </EmptyBlock>
      ) : (
        <>
          {p && open > 0 && (
            <>
              <div
                role="img"
                aria-label={`الطلبات المفتوحة ${open}: ` + PIPELINE.map((s) => `${s.label} ${p[s.key]}`).join('، ')}
                className="mx-4 mb-2 mt-3.5 flex h-2.5 gap-0.5 overflow-hidden rounded-md"
              >
                {PIPELINE.map((s) => p[s.key] > 0 && <span key={s.key} style={{ flex: p[s.key], background: s.color }} />)}
              </div>
              <ul className="flex flex-wrap gap-x-3.5 gap-y-1 px-4 pb-3 text-[12px] text-muted">
                {PIPELINE.map((s) => (
                  <li key={s.key} className="inline-flex items-center gap-1.5">
                    <i aria-hidden="true" className="size-2.5 rounded-[3px]" style={{ background: s.color }} />
                    {s.label} <b dir="ltr" className="tabular-nums text-ink">{formatCount(p[s.key])}</b>
                  </li>
                ))}
              </ul>
            </>
          )}

          {minis.length > 0 && (
            <div className={cn('grid gap-px border-y border-line-2 bg-line-2', minis.length === 3 ? 'grid-cols-3' : minis.length === 2 ? 'grid-cols-2' : 'grid-cols-1')}>
              {minis.map((m) => {
                const inner = (
                  <>
                    <div dir="ltr" className={cn('text-end text-[18px] font-extrabold leading-snug tabular-nums', m.warn ? 'text-warning' : 'text-navy-900')}>{formatCount(m.value)}</div>
                    <div className="text-[11.5px] text-muted">{m.label}</div>
                  </>
                )
                return m.href ? (
                  <Link key={m.key} href={m.href} className="bg-white px-3 py-2.5 transition-colors hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-gold-500/70">{inner}</Link>
                ) : (
                  <div key={m.key} className="bg-white px-3 py-2.5">{inner}</div>
                )
              })}
            </div>
          )}

          {advisory.upcoming.length > 0 && (
            <>
              <div className="px-4 pb-1 pt-3 text-[12.5px] font-bold text-ink-2">أقرب الاستحقاقات</div>
              <ul className="divide-y divide-line-2 pb-1.5">
                {advisory.upcoming.map((u) => {
                  const late = u.days < 0
                  const expired = u.kind === 'contract_expired'
                  const Icon = u.kind === 'obligation' ? CalendarClock : expired ? Hourglass : FileCheck
                  const tone = expired ? 'neutral' : late ? 'danger' : u.days <= 7 ? 'warning' : 'info'
                  const kindLabel = u.kind === 'obligation' ? 'التزام' : expired ? 'عقد منتهٍ' : 'عقد ينتهي'
                  const whenText = expired ? `انتهى ${lateBy(u.days).replace('منذ', 'قبل')}` : late ? `متأخر ${lateBy(u.days)}` : relativeDays(u.days)
                  return (
                    <li key={u.href + u.date} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2.5 px-4 py-2">
                      <span aria-hidden="true" className={cn('grid size-7 place-items-center rounded-lg', TONE[tone])}><Icon className="size-[15px]" /></span>
                      <div className="min-w-0">
                        <Link href={u.href} className="block truncate rounded text-[13px] font-semibold text-ink underline-offset-[3px] hover:text-navy-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-500/70">
                          {u.title}
                        </Link>
                        <span className="block truncate text-[12px] text-subtle">{[kindLabel, u.client].filter(Boolean).join(' · ')}</span>
                      </div>
                      <Pill tone={tone}>{whenText}</Pill>
                    </li>
                  )
                })}
              </ul>
            </>
          )}
        </>
      )}
    </Card>
  )
}
