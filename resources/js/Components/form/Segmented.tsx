import { cn } from '@/lib/utils'
import { useRovingRadio } from './useRovingRadio'

/**
 * A segmented control for a short closed set (a status, a role, a reminder).
 * A real radiogroup; name it with `labelledBy` (a visible label) or `label`.
 */
export function Segmented<V extends string>({ options, value, onChange, label, labelledBy, size = 'md' }: {
  options: { value: V; label: string }[]
  value: V | ''
  onChange: (value: V) => void
  label?: string
  labelledBy?: string
  size?: 'md' | 'sm'
}) {
  const radio = useRovingRadio(options.map((o) => o.value), value, onChange)

  return (
    <div
      role="radiogroup"
      aria-label={labelledBy ? undefined : label}
      aria-labelledby={labelledBy}
      className="inline-flex flex-wrap gap-0.5 self-start rounded-[10px] border border-line bg-surface-2 p-[3px]"
    >
      {options.map((o, i) => {
        const on = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            {...radio(i)}
            className={cn(
              'whitespace-nowrap rounded-[7px] font-bold transition-colors',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-500/70',
              size === 'sm' ? 'h-7 px-2.5 text-[12px]' : 'h-8 px-[13px] text-[12.5px]',
              on ? 'bg-white text-navy-900 shadow-[0_1px_3px_rgba(22,35,63,0.12)]' : 'text-muted hover:text-navy-800',
            )}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}
