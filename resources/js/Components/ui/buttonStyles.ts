import { cn } from '@/lib/utils'

/**
 * The litigation pages' buttons, on tokens: one place for the kit's `.btn`
 * family so a Link and a <button> carrying the same role look identical.
 */
export type BtnVariant = 'primary' | 'ghost' | 'gold' | 'danger' | 'text'
export type BtnSize = 'sm' | 'md' | 'lg'

const VARIANT: Record<BtnVariant, string> = {
  primary: 'bg-navy-800 text-white hover:bg-navy-700',
  ghost:   'border border-line bg-white text-navy-800 hover:border-line-strong hover:bg-surface-2',
  gold:    'bg-gold-500 text-navy-900 hover:bg-gold-400',
  danger:  'bg-danger text-white hover:brightness-90',
  text:    'h-auto px-0 text-[12.5px] text-navy-700 hover:text-gold-700',
}

const SIZE: Record<BtnSize, string> = {
  sm: 'h-[30px] gap-1.5 rounded-lg px-2.5 text-[12.5px] [&>svg]:size-3.5',
  md: 'h-9 gap-1.5 rounded-[9px] px-[13px] text-[13px] [&>svg]:size-4',
  lg: 'h-[42px] gap-2 rounded-[10px] px-[18px] text-[14px] [&>svg]:size-4',
}

export function btn(variant: BtnVariant = 'ghost', size: BtnSize = 'md', className?: string): string {
  return cn(
    'inline-flex shrink-0 items-center justify-center whitespace-nowrap font-bold transition-colors',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-500/70 focus-visible:ring-offset-1',
    'disabled:cursor-not-allowed disabled:opacity-55',
    variant === 'text' ? 'gap-1' : SIZE[size],
    VARIANT[variant],
    className,
  )
}

/** A 30px square icon action in a table row (call, ⋯). */
export const ICON_ACTION =
  'grid size-[30px] shrink-0 place-items-center rounded-lg border border-transparent text-subtle transition-colors ' +
  'hover:border-line hover:bg-surface-2 hover:text-navy-800 ' +
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-500/70'

/** «كل قضايا العميل ‹» — a bold inline link. */
export const TEXT_LINK =
  'inline-flex items-center gap-1 rounded text-[12.5px] font-bold text-navy-700 transition-colors hover:text-gold-700 ' +
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-500/70'
