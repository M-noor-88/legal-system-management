import { Head, router } from '@inertiajs/react'
import { motion } from 'framer-motion'
import { CalendarClock, RefreshCw } from 'lucide-react'
import PortalLayout from '@/Layouts/PortalLayout'
import { CARD, RISE, STACK, Badge, PortalPageHead, PortalEmpty } from '@/Components/portal/PortalKit'
import { Pager } from '@/Components/ui/DataTable'
import { obligationStatus, obligationDueRisk, recurrenceLabel } from '@/lib/advisory'
import { fmtCalendar } from '@/lib/dates'
import { useLookup } from '@/lib/lookups'
import { cn } from '@/lib/utils'
import type { PortalObligation } from '@/types/models'

interface Props {
  obligations: {
    data: PortalObligation[]
    current_page: number; last_page: number; per_page: number; total: number
    from: number | null; to: number | null
    prev_page_url: string | null; next_page_url: string | null
  }
  tab:       string | null
  tabCounts: { upcoming: number; closed: number }
}

/**
 * The company's own deadlines.
 *
 * Notice what is NOT on this screen: the internal note the office wrote to
 * itself, and the name of the officer who owns it. Neither is fetched from the
 * database at all on this route — the confidentiality decision lives in the
 * controller's `select` list, not in what this component chooses to render.
 */
export default function PortalObligationsIndex({ obligations, tab, tabCounts }: Props) {
  const type = useLookup('obligation_type')

  const tabs: { key: string | null; label: string; count: number }[] = [
    { key: null,       label: 'الكل',    count: tabCounts.upcoming + tabCounts.closed },
    { key: 'upcoming', label: 'قادمة',   count: tabCounts.upcoming },
    { key: 'closed',   label: 'منتهية',  count: tabCounts.closed },
  ]

  function go(key: string | null) {
    router.get('/portal/obligations', key ? { tab: key } : {}, { preserveState: true, replace: true })
  }

  return (
    <PortalLayout title="الالتزامات والمواعيد">
      <Head title="الالتزامات والمواعيد" />

      <PortalPageHead
        icon={<CalendarClock className="size-6" />}
        title="الالتزامات والمواعيد"
        subtitle="المواعيد النظامية التي يتابعها المكتب نيابةً عنكم"
      />

      <div role="tablist" aria-label="حالة الالتزامات" className="mb-5 flex flex-wrap gap-1.5">
        {tabs.map((t) => {
          const on = (tab ?? null) === t.key
          return (
            <button
              key={t.key ?? 'all'}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => go(t.key)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-bold transition-colors',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1e2f54]/30',
                on ? 'bg-[#1e2f54] text-white' : 'bg-white text-[#5b6677] hover:bg-[#eef1f6] hover:text-[#1e2f54]',
              )}
            >
              {t.label}
              <span dir="ltr" className={cn('rounded-full px-1.5 text-[11px] font-bold tabular-nums',
                on ? 'bg-white/15 text-white' : 'bg-[#eef1f6] text-[#5b6677]')}>
                {t.count}
              </span>
            </button>
          )
        })}
      </div>

      {obligations.data.length === 0 ? (
        <div className={CARD}>
          <PortalEmpty
            icon={<CalendarClock className="size-7" />}
            title={tab ? 'لا التزامات في هذا القسم' : 'لا التزامات مسجّلة'}
            description={tab
              ? 'جرّبوا قسماً آخر لمتابعة بقية مواعيدكم.'
              : 'سيظهر هنا كل موعد نظامي يتابعه المكتب لكم — تجديد رخصة، رد على جهة، اجتماع دوري.'}
          />
        </div>
      ) : (
        <>
          <motion.div
            variants={STACK}
            initial="initial"
            animate="animate"
            className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3"
          >
            {obligations.data.map((o) => {
              const due    = obligationDueRisk(o.due_date, o.status)
              const status = obligationStatus(o.status)

              return (
                <motion.article
                  key={o.id}
                  variants={RISE}
                  className={cn(CARD, 'flex flex-col gap-3 p-5', due.risk === 'overdue' && 'ring-1 ring-[#d24a4a]/25')}
                >
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-[12.5px] text-[#8a94a6]">{type.label(o.type)}</span>
                    <Badge tone={status.tone}>{status.label}</Badge>
                  </div>

                  <h2 className="flex-1 text-[15px] font-bold leading-snug text-[#16233f]">{o.title}</h2>

                  <div className="flex flex-wrap items-center gap-2 border-t border-[#eef1f6] pt-3 text-[12.5px] text-[#5b6677]">
                    <span dir="ltr" className="tabular-nums">{fmtCalendar(o.due_date)}</span>
                    {due.text && (
                      <span className={cn('rounded-full px-2 py-0.5 text-[11.5px] font-bold', due.tone)}>{due.text}</span>
                    )}
                    {o.recurrence !== 'none' && (
                      <span className="ms-auto inline-flex items-center gap-1 text-[12px] text-[#8a94a6]">
                        <RefreshCw className="size-3" />
                        {recurrenceLabel(o.recurrence)}
                      </span>
                    )}
                  </div>
                </motion.article>
              )
            })}
          </motion.div>

          <div className={cn(CARD, 'mt-4')}>
            <Pager page={obligations} unitLabel="التزام" />
          </div>
        </>
      )}
    </PortalLayout>
  )
}
