import type { ReactNode } from 'react'

/**
 * A list page's head: the title on its navy tile, one living sentence under it
 * (never a wall of stat cards), and the page actions on the far side.
 */
export function PageHead({ icon, title, sub, actions }: {
  icon: ReactNode
  title: string
  sub?: ReactNode
  actions?: ReactNode
}) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="min-w-0">
        <div className="flex items-center gap-2.5">
          <span aria-hidden="true" className="grid size-[34px] shrink-0 place-items-center rounded-[10px] bg-navy-900 text-gold-400 shadow-[inset_0_-2px_0_var(--color-gold-500)] [&>svg]:size-[18px]">{icon}</span>
          <h1 className="text-[22px] font-extrabold leading-[1.3] text-navy-900">{title}</h1>
        </div>
        {sub && <p className="mt-[5px] max-w-[880px] text-[13.5px] text-muted [&_b]:font-bold [&_b]:text-ink">{sub}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

/** The empty block inside a list card — a new office, or a filter that matched nothing. */
export function ListEmpty({ icon, title, children, actions }: {
  icon: ReactNode
  title: string
  children?: ReactNode
  actions?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-1.5 px-5 py-[34px] text-center text-muted">
      <span aria-hidden="true" className="mb-1 grid size-12 place-items-center rounded-[13px] border border-gold-100 bg-gold-50 text-gold-700 [&>svg]:size-5">{icon}</span>
      <b className="text-[15px] text-navy-900">{title}</b>
      {children && <p className="max-w-[420px] text-[12.5px]">{children}</p>}
      {actions && <div className="mt-2 flex flex-wrap justify-center gap-2">{actions}</div>}
    </div>
  )
}
