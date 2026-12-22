import { useCallback, useState } from 'react'
import { LayoutGrid, List } from 'lucide-react'
import { cn } from '@/lib/utils'

export type ViewMode = 'cards' | 'table'

const STORE_PREFIX = 'viewMode.'

function isMode(value: unknown): value is ViewMode {
  return value === 'cards' || value === 'table'
}

/**
 * Remembered choice of layout for one list screen.
 *
 * ⭐ It lives in `localStorage`, not on the server, and that is the whole point:
 * this is a preference about the reader's own eyes, not a fact about the record.
 * Round-tripping it through the URL would put it in every shared link, and
 * storing it per account would need a column, a migration and a write on every
 * toggle — for something the browser already remembers for free.
 *
 * Keyed per screen (`viewMode.portal.requests`), because the answer genuinely
 * differs: a reader may want cards for six contracts and a table for ninety
 * requests. One shared key would make each screen fight the other.
 *
 * Read once in the initialiser rather than in an effect — an effect would paint
 * cards first and snap to the table a frame later, which reads as a glitch.
 * Guarded for a missing/blocked `window`, the same way PageGuide is.
 */
export function useViewMode(key: string, fallback: ViewMode = 'cards'): [ViewMode, (next: ViewMode) => void] {
  const [mode, setMode] = useState<ViewMode>(() => {
    if (typeof window === 'undefined') return fallback
    try {
      const stored = window.localStorage.getItem(STORE_PREFIX + key)
      return isMode(stored) ? stored : fallback
    } catch {
      return fallback
    }
  })

  const choose = useCallback((next: ViewMode) => {
    setMode(next)
    try {
      window.localStorage.setItem(STORE_PREFIX + key, next)
    } catch {
      /* Storage blocked (private mode, quota) — the choice still applies to
         this visit; only the memory of it is lost. Never a reason to throw. */
    }
  }, [key])

  return [mode, choose]
}

/**
 * Two-way segmented control: the same list as cards, or as a table.
 *
 * `radiogroup` rather than two toggle buttons — the two are mutually exclusive
 * and a screen reader should announce "1 of 2", not two unrelated switches.
 * Labels stay visible from `sm` up and collapse to icons on a phone, where the
 * table is the less useful of the two anyway.
 */
export function ViewToggle({ value, onChange, label = 'طريقة العرض' }: {
  value: ViewMode
  onChange: (next: ViewMode) => void
  label?: string
}) {
  const options: { mode: ViewMode; label: string; icon: React.ReactNode }[] = [
    { mode: 'cards', label: 'بطاقات', icon: <LayoutGrid className="size-3.5" /> },
    { mode: 'table', label: 'جدول',   icon: <List className="size-3.5" /> },
  ]

  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="inline-flex items-center gap-1 rounded-lg border border-[#e3e8f0] bg-white p-1"
    >
      {options.map((option) => {
        const on = value === option.mode
        return (
          <button
            key={option.mode}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={option.label}
            onClick={() => onChange(option.mode)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[12.5px] font-bold transition-colors',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1e2f54]/30',
              on
                ? 'bg-[#1e2f54] text-white'
                : 'text-[#5b6677] hover:bg-[#eef1f6] hover:text-[#1e2f54]',
            )}
          >
            {option.icon}
            <span className="hidden sm:inline">{option.label}</span>
          </button>
        )
      })}
    </div>
  )
}
