import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { TONE } from '@/Components/dashboard/kit'
import type { ToneKey } from '@/lib/statuses'
import { useRovingRadio } from './useRovingRadio'

export interface Choice<V extends string> {
  value: V
  title: string
  description?: string
  icon: ReactNode
  tone?: ToneKey
}

/**
 * Large radio cards for a choice that reshapes the form beneath it (client
 * type, case kind). A real radiogroup: one tab stop, arrows move the choice.
 */
export function ChoiceCards<V extends string>({ label, labelledBy, choices, value, onChange, layout = 'wide' }: {
  label?: string
  labelledBy?: string
  choices: Choice<V>[]
  value: V | ''
  onChange: (value: V) => void
  /** `tiles` — four small upright cards to a row (two under 900px): a hearing's result. */
  layout?: 'wide' | 'tiles'
}) {
  const radio = useRovingRadio(choices.map((c) => c.value), value, onChange)
  const tiles = layout === 'tiles'

  return (
    <div
      role="radiogroup"
      aria-label={labelledBy ? undefined : label}
      aria-labelledby={labelledBy}
      className={cn('grid gap-2.5', tiles ? 'grid-cols-2 min-[900px]:grid-cols-4' : 'grid-cols-1 min-[560px]:grid-cols-2')}
    >
      {choices.map((c, i) => {
        const on = c.value === value
        return (
          <button
            key={c.value}
            type="button"
            {...radio(i)}
            className={cn(
              'relative flex rounded-xl border-[1.5px] text-start transition-colors',
              tiles ? 'flex-col items-start gap-2 p-3' : 'items-start gap-3 px-3.5 py-[13px]',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-500/70 focus-visible:ring-offset-1',
              on ? 'border-navy-700 bg-navy-25 ring-[3px] ring-navy-800/8' : 'border-line bg-white hover:border-line-strong hover:bg-surface-2',
            )}
          >
            <span aria-hidden="true" className={cn('grid size-10 shrink-0 place-items-center rounded-[10px] [&>svg]:size-5', TONE[c.tone ?? 'navy'])}>{c.icon}</span>
            <span className="min-w-0">
              <span className="block text-[14px] font-extrabold text-navy-900">{c.title}</span>
              {c.description && <span className="mt-px block text-[12px] leading-[1.6] text-subtle">{c.description}</span>}
            </span>
            <span aria-hidden="true" className={cn(
              'grid size-5 shrink-0 place-items-center rounded-full border-2',
              tiles ? 'absolute end-2.5 top-2.5' : 'ms-auto',
              on ? 'border-navy-800 bg-navy-800' : 'border-line-strong',
            )}>
              {on && <span className="size-[7px] rounded-full bg-white" />}
            </span>
          </button>
        )
      })}
    </div>
  )
}
