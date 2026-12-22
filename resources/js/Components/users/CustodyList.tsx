import { Link } from '@inertiajs/react'
import { ChevronLeft } from 'lucide-react'
import type { CustodyItem } from '@/types/users'

/**
 * What an account still holds, one line per kind of work: the number, what it
 * is, and — when the viewer may open that list — a link to it already filtered.
 * Used on the profile and inside the deactivation dialog, so both say the same.
 */
export function CustodyList({ items }: { items: CustodyItem[] }) {
  return (
    <ul className="grid gap-1.5">
      {items.map((item) => {
        const body = (
          <>
            <b dir="ltr" className="min-w-[2ch] text-[15px] tabular-nums text-navy-900">{item.count}</b>
            <span className="min-w-0 flex-1 text-[13px] text-ink-2">{item.label}</span>
            {item.href && <ChevronLeft className="size-3.5 shrink-0 text-faint" aria-hidden="true" />}
          </>
        )

        return (
          <li key={item.key}>
            {item.href ? (
              <Link
                href={item.href}
                className="flex items-center gap-2.5 rounded-lg border border-line bg-white px-3 py-2 transition-colors hover:border-line-strong hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-500/70"
              >
                {body}
              </Link>
            ) : (
              <div className="flex items-center gap-2.5 rounded-lg border border-line-2 bg-surface-2 px-3 py-2">{body}</div>
            )}
          </li>
        )
      })}
    </ul>
  )
}
