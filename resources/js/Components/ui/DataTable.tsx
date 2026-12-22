import { Link } from '@inertiajs/react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface Column<T> {
  key:       string
  header:    string
  className?: string
  render:    (row: T) => React.ReactNode
}

interface DataTableProps<T> {
  columns:    Column<T>[]
  data:       T[]
  keyExtract: (row: T) => string
  onRowClick?: (row: T) => void
  className?:  string
}

export function DataTable<T>({ columns, data, keyExtract, onRowClick, className }: DataTableProps<T>) {
  return (
    <div className={cn('overflow-x-auto', className)}>
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50">
            {columns.map((col) => (
              <th
                key={col.key}
                scope="col"
                className={cn(
                  'px-4 py-3 text-right text-xs font-semibold text-slate-500 uppercase tracking-wide whitespace-nowrap',
                  col.className,
                )}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((row) => (
            <tr
              key={keyExtract(row)}
              onClick={() => onRowClick?.(row)}
              className={cn(
                'border-b border-slate-100 transition-colors duration-100',
                onRowClick && 'cursor-pointer hover:bg-slate-50/70',
              )}
            >
              {columns.map((col) => (
                <td key={col.key} className={cn('px-4 py-3 text-slate-700', col.className)}>
                  {col.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/**
 * Full pager: the visible range, the true total, a page-size control, and
 * prev/next that are *inert* when there is no target — the older `Pagination`
 * below relies on the caller passing `'#'`, which navigates to nowhere on the
 * last page.
 *
 * Renders even on a single page: operators read the total as data, not as a
 * navigation affordance.
 */
export function Pager({ page, meta, perPageOptions, onPerPage, unitLabel, showRange = true }: {
  page: {
    current_page: number
    last_page: number
    per_page: number
    total: number
    from: number | null
    to: number | null
    prev_page_url: string | null
    next_page_url: string | null
  }
  meta?: React.ReactNode
  perPageOptions?: number[]
  onPerPage?: (n: number) => void
  /** Counted noun, e.g. "مهمة". */
  unitLabel: string
  /** Off where the page already states the range (the list pages' applied-filters bar). */
  showRange?: boolean
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-t border-line-2 px-5 py-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {showRange && <span className="text-[12.5px] text-muted">
          {page.total > 0 ? (
            <>
              <span dir="ltr" className="font-bold tabular-nums text-navy-800">{page.from}–{page.to}</span>
              {' من '}
              <span dir="ltr" className="font-bold tabular-nums text-navy-800">{page.total}</span>
              {` ${unitLabel}`}
            </>
          ) : `لا توجد نتائج`}
        </span>}

        {perPageOptions && onPerPage && (
          <label className="flex items-center gap-1.5 text-[12.5px] text-muted">
            <span>لكل صفحة</span>
            <select
              value={page.per_page}
              onChange={(e) => onPerPage(Number(e.target.value))}
              aria-label="عدد الصفوف في الصفحة"
              className="h-7 rounded-md border border-line bg-white px-1.5 text-[12.5px] font-semibold text-navy-800 focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-800/15"
            >
              {perPageOptions.map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
          </label>
        )}

        {meta}
      </div>

      <div className="flex items-center gap-2">
        <span className="text-[12.5px] text-muted">
          صفحة <span dir="ltr" className="font-bold tabular-nums text-navy-800">{page.current_page}</span>
          {' من '}
          <span dir="ltr" className="font-bold tabular-nums text-navy-800">{page.last_page || 1}</span>
        </span>
        <PageLink label="السابق" icon={<ChevronRight className="size-4" />} href={page.prev_page_url} />
        <PageLink label="التالي" icon={<ChevronLeft className="size-4" />} href={page.next_page_url} trailing />
      </div>
    </div>
  )
}

/** Renders as an inert span when there is no target, so a null page URL can
 *  never be navigated to and never takes keyboard focus. */
function PageLink({ label, icon, href, trailing }: {
  label: string; icon: React.ReactNode; href: string | null; trailing?: boolean
}) {
  const classes = cn(
    'inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-[13px] font-semibold transition-colors',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-800/30',
    href ? 'bg-white text-navy-800 hover:border-line-strong hover:bg-surface-2' : 'cursor-not-allowed bg-surface-2 text-disabled',
  )

  if (!href) {
    return <span className={classes} aria-disabled="true">{!trailing && icon}{label}{trailing && icon}</span>
  }

  return (
    <Link href={href} preserveScroll preserveState className={classes}>
      {!trailing && icon}{label}{trailing && icon}
    </Link>
  )
}

interface PaginationProps {
  currentPage: number
  lastPage:    number
  onPrev:      () => void
  onNext:      () => void
}

export function Pagination({ currentPage, lastPage, onPrev, onNext }: PaginationProps) {
  return (
    <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100">
      <p className="text-sm text-slate-500">
        الصفحة {currentPage} من {lastPage}
      </p>
      <div className="flex gap-2">
        <button
          onClick={onPrev}
          disabled={currentPage <= 1}
          className="px-3 py-1.5 text-sm border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          السابق
        </button>
        <button
          onClick={onNext}
          disabled={currentPage >= lastPage}
          className="px-3 py-1.5 text-sm border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          التالي
        </button>
      </div>
    </div>
  )
}
