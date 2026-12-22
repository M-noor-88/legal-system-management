import type { ReactNode } from 'react'

/**
 * The form's action bar, stuck to the bottom of the viewport so «حفظ» is never
 * a scroll away on a long form.
 */
export function FormBar({ children }: { children: ReactNode }) {
  return (
    <div className="sticky bottom-0 z-20 mt-4 flex flex-wrap items-center gap-2.5 rounded-xl border border-line bg-white/95 px-4 py-3 shadow-[0_-6px_20px_rgba(22,35,63,0.06)] backdrop-blur-[6px]">
      {children}
    </div>
  )
}

/**
 * The form's sticky side column — a live preview of the record and what is still
 * missing. Under 1100px the form is one column and this follows the fields.
 */
export function PreviewAside({ children, label }: { children: ReactNode; label: string }) {
  return (
    <aside aria-label={label} className="grid gap-3.5 min-[1100px]:sticky min-[1100px]:top-[76px]">
      {children}
    </aside>
  )
}

/** The two-column form layout: fields, then the 340px aside (stacked below 1100px). */
export function FormLayout({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-1 items-start gap-5 min-[1100px]:grid-cols-[minmax(0,1fr)_340px]">{children}</div>
}
