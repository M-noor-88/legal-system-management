import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronDown, Search, X } from 'lucide-react'
import { cn } from '@/lib/utils'

/** The toolbar row of a list card: search first, then the selects. */
export function ListToolbar({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('flex flex-wrap items-center gap-2 p-3', className)}>{children}</div>
}

const SEARCH_DEBOUNCE_MS = 300

/**
 * A debounced search box (300ms, as on the tasks list).
 *
 * `value` is what the server last applied. The box keeps its own text so typing
 * is instant, and remembers the last term it SENT in a ref rather than reading
 * `value`: a clear-all navigation resolves asynchronously, and comparing against
 * stale props would let a queued timer re-apply the very term just cleared.
 */
export function SearchInput({ value, onSearch, label, placeholder, className }: {
  value: string | null
  onSearch: (term: string) => void
  /** The accessible name, e.g. «البحث في العملاء». */
  label: string
  placeholder?: string
  className?: string
}) {
  const [text, setText] = useState(value ?? '')
  const sent = useRef(value ?? '')

  // The server moved on without us (clear-all, a chip removed): follow it.
  useEffect(() => {
    if ((value ?? '') !== sent.current) {
      sent.current = value ?? ''
      setText(value ?? '')
    }
  }, [value])

  useEffect(() => {
    if (text.trim() === sent.current.trim()) return
    const timer = window.setTimeout(() => {
      sent.current = text
      onSearch(text.trim())
    }, SEARCH_DEBOUNCE_MS)
    return () => window.clearTimeout(timer)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text])

  return (
    <label className={cn('relative min-w-[220px] flex-[1_1_280px]', className)}>
      <span className="sr-only">{label}</span>
      <Search aria-hidden="true" className="pointer-events-none absolute start-[11px] top-1/2 size-4 -translate-y-1/2 text-faint" />
      <input
        type="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Escape' && text) { e.preventDefault(); setText('') } }}
        placeholder={placeholder}
        className={cn(
          'h-[38px] w-full rounded-[9px] border border-line bg-white pe-9 ps-9 text-[13px] text-ink',
          'placeholder:text-faint focus:border-navy-700 focus:outline-none focus:ring-[3px] focus:ring-navy-800/12',
          '[&::-webkit-search-cancel-button]:appearance-none',
        )}
      />
      {text && (
        <button
          type="button"
          onClick={() => setText('')}
          aria-label="مسح البحث"
          className="absolute end-2 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-md text-faint transition-colors hover:bg-line-2 hover:text-navy-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-500/70"
        >
          <X className="size-3.5" aria-hidden="true" />
        </button>
      )}
    </label>
  )
}

/** A toolbar select — the kit's `.sel`, chevron on the end side. */
export function FilterSelect({ value, onChange, label, children, className, size = 'md' }: {
  value: string | number
  onChange: (value: string) => void
  /** The accessible name — a toolbar select has no visible label. */
  label: string
  children: ReactNode
  className?: string
  size?: 'md' | 'sm'
}) {
  return (
    <span className={cn('relative inline-flex min-w-0', className)}>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={label}
        className={cn(
          'w-full min-w-0 appearance-none border border-line bg-white pe-[30px] ps-[11px] text-ink',
          'focus:border-navy-700 focus:outline-none focus:ring-[3px] focus:ring-navy-800/12',
          size === 'sm' ? 'h-[30px] rounded-lg text-[12.5px]' : 'h-[38px] rounded-[9px] text-[13px]',
        )}
      >
        {children}
      </select>
      <ChevronDown aria-hidden="true" className="pointer-events-none absolute end-2.5 top-1/2 size-3.5 -translate-y-1/2 text-faint" />
    </span>
  )
}
