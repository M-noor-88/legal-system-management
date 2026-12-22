import { type ReactNode, useState } from 'react'
import { Head, router } from '@inertiajs/react'
import { motion } from 'framer-motion'
import { Download, SlidersHorizontal } from 'lucide-react'
import AppLayout from '@/Layouts/AppLayout'
import { Breadcrumb } from '@/Components/shared/Breadcrumb'
import { CARD, BTN, STACK, RISE, PageShell, PageHead, CardHead } from '@/Components/shared/DetailKit'
import { cn } from '@/lib/utils'

export interface ReportFilters {
  from: string
  to: string
}

/** Shared chrome for every report page: header, date-range filter, CSV export. */
export function ReportLayout({
  icon, title, subtitle, baseUrl, filters, children, params, controls, parent,
}: {
  icon: ReactNode
  title: string
  subtitle?: string
  baseUrl: string
  filters: ReportFilters
  children: ReactNode
  /**
   * Extra query params this report is filtered by, carried through BOTH the
   * apply button and the CSV link. Without them a report with its own filter
   * would silently drop it the moment the reader changed the dates, and export
   * a different data set from the one on screen.
   */
  params?: Record<string, string | null | undefined>
  /** Extra filter controls, rendered beside the two date fields. */
  controls?: ReactNode
  /**
   * Where the breadcrumb goes above this report. Defaults to /reports — which
   * is gated on `reports.financial`, so a report reachable with a different key
   * must point somewhere its own readers can actually open.
   */
  parent?: { label: string; href: string }
}) {
  const [from, setFrom] = useState(filters.from)
  const [to, setTo] = useState(filters.to)

  const up = parent ?? { label: 'التقارير', href: '/reports' }

  // Drop empty values rather than sending `client=`: an empty string is not the
  // same as "no filter" to a controller that checks `filled()`.
  const extra = Object.fromEntries(
    Object.entries(params ?? {}).filter(([, v]) => v !== null && v !== undefined && v !== ''),
  ) as Record<string, string>

  function apply() {
    router.get(baseUrl, { ...extra, from, to }, { preserveState: true, preserveScroll: true })
  }

  // Built from `filters`/`params` — the server-confirmed state — never from the
  // local date inputs, so the export always matches what is rendered.
  const csvHref = `${baseUrl}?${new URLSearchParams({
    ...extra, from: filters.from, to: filters.to, export: 'csv',
  }).toString()}`

  return (
    <AppLayout>
      <Head title={title} />
      <PageShell>
        <Breadcrumb
          items={[
            { label: 'الرئيسية', href: '/dashboard' },
            { label: up.label, href: up.href },
            { label: title },
          ]}
        />

        <PageHead
          icon={icon}
          title={title}
          subtitle={subtitle}
          actions={
            <a href={csvHref} className={BTN.ghost}>
              <Download className="size-4" />
              تصدير CSV
            </a>
          }
        />

        <motion.div variants={STACK} initial="initial" animate="animate" className="space-y-5">
          <motion.div variants={RISE} className={cn(CARD, 'p-4')}>
            <div className="flex flex-wrap items-end gap-3">
              <DateField label="من تاريخ" value={from} onChange={setFrom} />
              <DateField label="إلى تاريخ" value={to} onChange={setTo} />
              {controls}
              <button onClick={apply} className={BTN.primary}>
                <SlidersHorizontal className="size-4" />
                تطبيق الفلتر
              </button>
              <span className="ms-auto self-center text-[12.5px] text-[#8a94a6]">
                الفترة: <span dir="ltr" className="font-mono">{filters.from}</span> — <span dir="ltr" className="font-mono">{filters.to}</span>
              </span>
            </div>
          </motion.div>

          {children}
        </motion.div>
      </PageShell>
    </AppLayout>
  )
}

function DateField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</label>
      <input
        type="date"
        dir="ltr"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-10 rounded-md border border-slate-200 bg-white px-3 text-sm tabular-nums transition-colors focus:border-[#1e2f54] focus:outline-none focus:ring-2 focus:ring-[#1e2f54]/20"
      />
    </div>
  )
}

/** Card with an icon-chip header for a chart or table block. */
export function ChartCard({ icon, title, action, children, className, iconClass }: {
  icon: ReactNode; title: string; action?: ReactNode; children: ReactNode; className?: string; iconClass?: string
}) {
  return (
    <motion.div variants={RISE} className={cn(CARD, className)}>
      <CardHead icon={icon} title={title} action={action} iconClass={iconClass} />
      <div className="p-5">{children}</div>
    </motion.div>
  )
}
