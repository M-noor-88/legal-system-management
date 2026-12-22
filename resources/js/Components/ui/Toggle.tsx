import { cn } from '@/lib/utils'

interface ToggleProps {
  checked:   boolean
  onChange:  () => void
  /** Accessible name — required, since the visible label sits outside the control. */
  label:     string
  disabled?: boolean
  id?:       string
}

/**
 * RTL-safe switch (Headless UI shape, hand-rolled).
 *
 * The `dir="ltr"` on the button is load-bearing: without it the knob travels the
 * wrong way inside an RTL document. The knob is a `block` span translated along
 * X rather than an absolutely-positioned one, so it tracks the button's own
 * direction instead of the page's.
 */
export function Toggle({ checked, onChange, label, disabled, id }: ToggleProps) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={onChange}
      dir="ltr"
      className={cn(
        'relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent',
        'transition-colors duration-200 ease-in-out',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1e2f54]/40 focus-visible:ring-offset-2',
        'disabled:cursor-not-allowed disabled:opacity-50',
        checked ? 'bg-[#1e2f54]' : 'bg-slate-300',
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'block h-5 w-5 rounded-full bg-white shadow-md ring-0',
          'transition-transform duration-200 ease-in-out',
          checked ? 'translate-x-5' : 'translate-x-0',
        )}
      />
    </button>
  )
}
