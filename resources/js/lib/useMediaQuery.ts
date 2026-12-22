import { useEffect, useState } from 'react'

/**
 * Whether a CSS media query currently matches, kept live.
 *
 * Environments without `matchMedia` (jsdom in tests, very old browsers) report
 * `fallback` — the desktop layout — rather than throwing.
 */
export function useMediaQuery(query: string, fallback = true): boolean {
  const supported = typeof window !== 'undefined' && typeof window.matchMedia === 'function'

  const [matches, setMatches] = useState<boolean>(() => (supported ? window.matchMedia(query).matches : fallback))

  useEffect(() => {
    if (!supported) return

    const mql = window.matchMedia(query)
    const onChange = () => setMatches(mql.matches)

    onChange()
    mql.addEventListener('change', onChange)

    return () => mql.removeEventListener('change', onChange)
  }, [query, supported])

  return matches
}

/** The breakpoint at which the sidebar stops being a drawer (Tailwind `lg`). */
export const DESKTOP_QUERY = '(min-width: 1024px)'
