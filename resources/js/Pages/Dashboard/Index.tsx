import { useState, type ReactNode } from 'react'
import { Head, router } from '@inertiajs/react'
import { CalendarDays, RotateCw } from 'lucide-react'
import AppLayout from '@/Layouts/AppLayout'
import { KhatamMark } from '@/Components/shell/Ornament'
import { KpiStrip } from '@/Components/dashboard/KpiStrip'
import { AttentionCard } from '@/Components/dashboard/AttentionCard'
import { DocketCard } from '@/Components/dashboard/DocketCard'
import { RecentCasesCard } from '@/Components/dashboard/RecentCasesCard'
import { FinanceCard } from '@/Components/dashboard/FinanceCard'
import { AdvisoryCard } from '@/Components/dashboard/AdvisoryCard'
import { TeamCard } from '@/Components/dashboard/TeamCard'
import { CaseTypesCard, PriorityCard, ReceiptsCard } from '@/Components/dashboard/Breakdowns'
import { OnboardingCard } from '@/Components/dashboard/OnboardingCard'
import { countNoun, formatDayLong, greeting } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { DashboardData, Kpis } from '@/Components/dashboard/types'
import type { PageProps } from '@/types/inertia'

type Props = PageProps & DashboardData

/** The one-sentence summary under the title — only what needs attention. */
function summary(kpis: Kpis): ReactNode[] {
  const parts: ReactNode[] = []

  if (kpis.hearings && kpis.hearings.next7 > 0) {
    parts.push(<b key="h">{countNoun(kpis.hearings.next7, { one: 'جلسة واحدة', two: 'جلستان', few: 'جلسات', many: 'جلسة' })}</b>, ' خلال 7 أيام')
  }
  if (kpis.tasks && kpis.tasks.overdue > 0) {
    if (parts.length) parts.push('، و')
    parts.push(<b key="t">{countNoun(kpis.tasks.overdue, { one: 'مهمة واحدة متأخرة', two: 'مهمتان متأخرتان', few: 'مهام متأخرة', many: 'مهمة متأخرة' })}</b>)
  }
  if (kpis.receivables && kpis.receivables.overdueCount > 0) {
    if (parts.length) parts.push('، و')
    parts.push(<b key="i">{countNoun(kpis.receivables.overdueCount, {
      one: 'فاتورة واحدة تجاوزت استحقاقها', two: 'فاتورتان تجاوزتا استحقاقهما', few: 'فواتير تجاوزت استحقاقها', many: 'فاتورة تجاوزت استحقاقها',
    })}</b>)
  }

  return parts
}

/**
 * The staff home — an operational overview ordered by urgency: headline
 * figures, what needs action, this court week, then trends and breakdowns.
 * Every section is computed server-side for what this user may see
 * (DashboardService); a section they may not see is absent, never zero.
 */
export default function DashboardIndex(props: Props) {
  const {
    today, generatedAt, firstName, access, kpis, attention, docket,
    recentCases, caseTypes, tasksByPriority, finance, advisory, team, onboarding,
  } = props

  const [refreshing, setRefreshing] = useState(false)

  function refresh() {
    router.reload({
      onStart: () => setRefreshing(true),
      onFinish: () => setRefreshing(false),
    })
  }

  const parts = summary(kpis)
  const hasSecondary = Boolean(finance || advisory || team)

  return (
    <AppLayout>
      <Head title="لوحة التحكم" />

      <div className="px-4 pb-12 pt-6 sm:px-6">
        {/* Page head */}
        <div className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <KhatamMark className="size-[26px] shrink-0 text-gold-500" />
              <h1 className="text-[22px] font-extrabold leading-tight text-navy-900">لوحة التحكم</h1>
            </div>
            <p className="mt-1.5 text-[13.5px] text-muted">
              {onboarding ? (
                <>مرحباً يا {firstName} — المكتب جاهز للبدء. أكمل الخطوات أدناه لتظهر المؤشرات.</>
              ) : (
                <>
                  {greeting()} يا {firstName}
                  {parts.length > 0 ? <> — {parts}.</> : ' — لا جلسات قريبة ولا أعمال متأخرة.'}
                </>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-white px-2.5 text-[12.5px] text-ink-2">
              <CalendarDays className="size-[15px] text-gold-600" aria-hidden="true" />
              {formatDayLong(today)}
            </span>
            <button
              type="button"
              onClick={refresh}
              disabled={refreshing}
              aria-label={`تحديث البيانات — آخر تحديث ${generatedAt}`}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-white px-2.5 text-[12.5px] text-ink-2 transition-colors hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-500/70 disabled:opacity-60"
            >
              <RotateCw className={cn('size-[15px] text-gold-600', refreshing && 'animate-spin motion-reduce:animate-none')} aria-hidden="true" />
              آخر تحديث <span dir="ltr" className="tabular-nums">{generatedAt}</span>
            </button>
          </div>
        </div>

        {onboarding && <OnboardingCard onboarding={onboarding} />}

        <KpiStrip kpis={kpis} access={access} today={today} />

        <div className={cn('grid items-start gap-4', hasSecondary && 'xl:grid-cols-[minmax(0,1.62fr)_minmax(0,1fr)]')}>
          <div className="grid min-w-0 gap-4">
            <AttentionCard items={attention} />
            {docket && <DocketCard docket={docket} today={today} />}
            {recentCases && <RecentCasesCard cases={recentCases} own={access.cases === 'own'} />}
          </div>

          {hasSecondary && (
            <div className="grid min-w-0 gap-4">
              {finance && <FinanceCard finance={finance} />}
              {advisory && <AdvisoryCard advisory={advisory} />}
              {team && <TeamCard team={team} />}
            </div>
          )}
        </div>

        {(caseTypes || tasksByPriority || finance) && (
          <div className="mt-4 grid items-start gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr))]">
            {caseTypes && <CaseTypesCard types={caseTypes} />}
            {tasksByPriority && <PriorityCard data={tasksByPriority} own={access.tasks === 'own'} />}
            {finance && <ReceiptsCard receipts={finance.receipts} />}
          </div>
        )}
      </div>
    </AppLayout>
  )
}
