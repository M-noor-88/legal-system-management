import { Link } from '@inertiajs/react'

export interface Crumb {
  label: string
  href?: string
}

/**
 * "You are here" trail. Last item renders as the bold current page;
 * earlier items with an `href` are links. RTL-safe, design-system styled.
 */
export function Breadcrumb({ items, className }: { items: Crumb[]; className?: string }) {
  return (
    <nav aria-label="مسار التنقل" className={className ?? 'mb-4 flex flex-wrap items-center gap-2 text-[13px] text-[#5b6677]'}>
      {items.map((item, i) => {
        const isLast = i === items.length - 1
        return (
          <span key={i} className="flex items-center gap-2">
            {item.href && !isLast ? (
              <Link href={item.href} className="rounded transition-colors hover:text-[#b8902a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9a227]/40">
                {item.label}
              </Link>
            ) : (
              <span className={isLast ? 'font-bold text-[#1e2f54]' : undefined}>{item.label}</span>
            )}
            {!isLast && <span className="text-[#8a94a6]" aria-hidden="true">/</span>}
          </span>
        )
      })}
    </nav>
  )
}
