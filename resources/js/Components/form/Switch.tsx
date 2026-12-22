import { cn } from '@/lib/utils'

/**
 * An on/off switch — the CLAUDE.md toggle pattern on tokens: `dir="ltr"` on the
 * button so the knob always travels left→right, a `block` knob (not absolute),
 * `translate-x-5` for ON.
 */
export function Switch({ checked, onChange, label, labelledBy, id, disabled }: {
  checked: boolean
  onChange: (next: boolean) => void
  /** The accessible name when no visible label names it. */
  label?: string
  labelledBy?: string
  id?: string
  /** While a change is being saved — a second click would undo the first. */
  disabled?: boolean
}) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={labelledBy ? undefined : label}
      aria-labelledby={labelledBy}
      aria-busy={disabled || undefined}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      dir="ltr"
      className={cn(
        'relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-500/70 focus-visible:ring-offset-2',
        'disabled:cursor-wait disabled:opacity-60',
        checked ? 'bg-navy-800' : 'bg-switch-off',
      )}
    >
      <span
        aria-hidden="true"
        className={cn('block size-5 rounded-full bg-white shadow-md transition-transform', checked ? 'translate-x-5' : 'translate-x-0')}
      />
    </button>
  )
}
