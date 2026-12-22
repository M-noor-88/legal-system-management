import type { ReactNode } from 'react'

/**
 * A numbered form section — the order of the numbers is the order the office
 * fills a paper intake form in. `id` names the heading for `aria-labelledby`.
 */
export function FormSection({ n, id, title, description, optional, children }: {
  n: number
  id: string
  title: ReactNode
  description?: ReactNode
  optional?: boolean
  children: ReactNode
}) {
  return (
    <section aria-labelledby={id} className="rounded-xl border border-line bg-white shadow-card">
      <div className="flex items-start gap-3 border-b border-line-2 px-[18px] py-3.5">
        <span aria-hidden="true" className="mt-px grid size-[26px] shrink-0 place-items-center rounded-full bg-navy-800 text-[12px] font-extrabold text-white">{n}</span>
        <div className="min-w-0">
          <h2 id={id} className="text-[14.5px] font-extrabold text-navy-900">
            {title}
            {optional && <span className="ms-1.5 text-[11px] font-semibold text-faint">اختياري</span>}
          </h2>
          {description && <p className="mt-px text-[12.5px] text-subtle">{description}</p>}
        </div>
      </div>
      <div className="grid gap-4 px-[18px] py-4">{children}</div>
    </section>
  )
}

/** The field grid inside a section: 4 columns, 2 under 900px, 1 under 560px. */
export function FieldGrid({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-1 gap-x-4 gap-y-3.5 min-[560px]:grid-cols-2 min-[900px]:grid-cols-4">{children}</div>
}
