import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { Search } from 'lucide-react'
import { cn } from '@/lib/utils'
import { inputClass } from './Field'

export interface ComboOption {
  value: string
  label: string
  /** A second line — city, registry number, open cases. */
  sub?: ReactNode
  /** Options sharing a group are listed under its heading. */
  group?: string
  icon?: ReactNode
  /** Trailing content — a status pill. */
  end?: ReactNode
  /** Extra text the search matches but the option does not show. */
  keywords?: string
}

/** Pause after the last keystroke before asking the server. */
const SEARCH_DEBOUNCE_MS = 250

/** Arabic-insensitive folding for matching: alef forms, taa marbuta, diacritics. */
function fold(s: string): string {
  return s
    .toLowerCase()
    .replace(/[ً-ْـ]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
}

/**
 * A searchable picker for a list too long for a `<select>` (clients on the case
 * form). ARIA combobox: the input owns a listbox, ↑/↓ move the active option,
 * Enter picks it, Esc closes. Picking reports the value; the caller decides how
 * to show the choice.
 *
 * Two modes. With `options` it filters a list it was given, in the browser.
 * With `search` it asks the server instead (`lib/options.ts` → GET /options/…):
 * debounced, the previous request aborted, at most a page of results — for
 * lists that grow with the office (clients, cases, requests).
 */
export function Combobox({ id, options = [], search, onPick, placeholder, footer, empty = 'لا نتائج مطابقة', describedBy, invalid }: {
  id: string
  options?: ComboOption[]
  /** Server-side search; when given, `options` is ignored. */
  search?: (query: string, signal: AbortSignal) => Promise<ComboOption[]>
  onPick: (value: string) => void
  placeholder?: string
  /** A last row under the list — «عميل غير مسجّل؟ سجّله أولاً». */
  footer?: ReactNode
  empty?: string
  describedBy?: string
  invalid?: boolean
}) {
  const listId = useId()
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const [remote, setRemote] = useState<ComboOption[]>([])
  const [loading, setLoading] = useState(false)

  // Server mode: one request per pause in typing; a newer query aborts the older.
  useEffect(() => {
    if (!search || !open) return
    const controller = new AbortController()
    setLoading(true)
    const timer = window.setTimeout(() => {
      search(query.trim(), controller.signal)
        .then((rows) => { setRemote(rows); setActive(0) })
        .catch(() => { if (!controller.signal.aborted) setRemote([]) })
        .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    }, SEARCH_DEBOUNCE_MS)
    return () => { window.clearTimeout(timer); controller.abort() }
  }, [search, query, open])

  const matches = useMemo(() => {
    if (search) return remote
    const q = fold(query.trim())
    return q ? options.filter((o) => fold(`${o.label} ${o.keywords ?? ''}`).includes(q)) : options
  }, [search, remote, options, query])

  function pick(o: ComboOption) {
    onPick(o.value)
    setQuery('')
    setOpen(false)
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setOpen(true)
      setActive((i) => Math.min(i + 1, matches.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((i) => Math.max(i - 1, 0))
    } else if (e.key === 'Enter' && open && matches[active]) {
      e.preventDefault()
      pick(matches[active])
    } else if (e.key === 'Escape' && open) {
      e.preventDefault()
      setOpen(false)
    }
  }

  let lastGroup: string | undefined

  return (
    <div className="relative">
      <div className="relative">
        <Search aria-hidden="true" className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-faint" />
        <input
          ref={inputRef}
          id={id}
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && matches[active] ? `${listId}-${active}` : undefined}
          aria-describedby={describedBy}
          aria-invalid={invalid || undefined}
          autoComplete="off"
          value={query}
          placeholder={placeholder}
          onChange={(e) => { setQuery(e.target.value); setOpen(true); setActive(0) }}
          onFocus={() => setOpen(true)}
          onBlur={() => window.setTimeout(() => setOpen(false), 120)}
          onKeyDown={onKeyDown}
          className={cn(inputClass(invalid), 'ps-9')}
        />
      </div>

      {open && (
        <div
          id={listId}
          role="listbox"
          className="absolute inset-x-0 top-[calc(100%+6px)] z-20 max-h-80 overflow-y-auto rounded-xl border border-line bg-white p-1.5 shadow-pop"
        >
          {matches.length === 0 && (
            <div role="status" className="px-2.5 py-3 text-[12.5px] text-subtle">{loading ? 'جارٍ البحث…' : empty}</div>
          )}
          {matches.map((o, i) => {
            const heading = o.group && o.group !== lastGroup ? o.group : null
            lastGroup = o.group
            return (
              <div key={o.value}>
                {heading && <div role="presentation" className="px-2.5 pb-1 pt-2 text-[11px] font-extrabold text-faint">{heading}</div>}
                <div
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={i === active}
                  onMouseDown={(e) => { e.preventDefault(); pick(o) }}
                  onMouseEnter={() => setActive(i)}
                  className={cn(
                    'grid w-full cursor-pointer grid-cols-[32px_minmax(0,1fr)_auto] items-center gap-2.5 rounded-[9px] px-2.5 py-2 text-start',
                    i === active && 'bg-navy-50',
                  )}
                >
                  <span aria-hidden="true" className="grid size-8 place-items-center rounded-lg">{o.icon}</span>
                  <span className="min-w-0">
                    <span className="block truncate text-[13.5px] font-bold text-ink">{o.label}</span>
                    {o.sub && <span className="block truncate text-[12px] text-subtle">{o.sub}</span>}
                  </span>
                  {o.end}
                </div>
              </div>
            )
          })}
          {footer}
        </div>
      )}
    </div>
  )
}
