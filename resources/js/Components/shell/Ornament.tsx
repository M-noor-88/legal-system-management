import { useId } from 'react'
import { cn } from '@/lib/utils'

/**
 * The khatam lattice — an axis square and a diamond overlapped into an
 * eight-point star, tiles meeting point to point. The classical geometric
 * motif, used as a faint ground behind the page top and the sidebar foot.
 *
 * Purely decorative: aria-hidden, no pointer events, and the fade comes from
 * the CSS mask classes in app.css (`ornament-corner`, `ornament-rise`).
 */
export function Ornament({ tone, className }: { tone: 'navy' | 'gold'; className?: string }) {
  // useId keeps two instances on one page from sharing a pattern id.
  const id = `khatam-${useId().replace(/:/g, '')}`
  const stroke = tone === 'navy' ? '#1e2f54' : '#dbb84e'
  const opacity = tone === 'navy' ? 0.13 : 1

  return (
    <div aria-hidden="true" className={cn('pointer-events-none select-none', className)}>
      <svg className="block size-full" focusable="false">
        <defs>
          <pattern id={id} width="56" height="56" patternUnits="userSpaceOnUse">
            <g fill="none" stroke={stroke} strokeWidth="1" strokeOpacity={opacity}>
              <path d="M28 0 56 28 28 56 0 28Z" />
              <rect x="8.2" y="8.2" width="39.6" height="39.6" />
              <circle cx="28" cy="28" r="5" />
            </g>
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#${id})`} />
      </svg>
    </div>
  )
}

/** The same geometry as a small mark — beside a page title. */
export function KhatamMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinejoin="round"
    >
      <path d="M12 2.4 21.6 12 12 21.6 2.4 12Z" />
      <rect x="5.2" y="5.2" width="13.6" height="13.6" />
      <circle cx="12" cy="12" r="2.2" />
    </svg>
  )
}
