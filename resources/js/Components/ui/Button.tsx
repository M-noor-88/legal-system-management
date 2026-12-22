import { Loader2 } from 'lucide-react'
import { forwardRef } from 'react'
import { cn } from '@/lib/utils'

const variants = {
  primary:   'bg-[#111d3c] text-white hover:bg-[#1a2d5a] shadow-sm',
  secondary: 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 shadow-sm',
  ghost:     'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
  danger:    'bg-rose-600 text-white hover:bg-rose-700 shadow-sm',
  gold:      'bg-[#c9a227] text-white hover:opacity-90 shadow-sm',
  link:      'text-[#111d3c] hover:text-[#1a2d5a] underline-offset-4 hover:underline',
} as const

const sizes = {
  sm:   'h-8 px-3 text-xs gap-1.5',
  md:   'h-9 px-4 text-sm gap-2',
  lg:   'h-11 px-6 text-sm gap-2.5',
  icon: 'h-9 w-9 p-0',
} as const

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?:   keyof typeof variants
  size?:      keyof typeof sizes
  isLoading?: boolean
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', isLoading, disabled, children, ...props }, ref) => {
    return (
      <button
        ref={ref}
        disabled={disabled || isLoading}
        className={cn(
          'inline-flex items-center justify-center rounded-md font-medium transition-all duration-150',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111d3c]/30',
          'disabled:opacity-60 disabled:cursor-not-allowed active:scale-[0.98]',
          variants[variant],
          sizes[size],
          className,
        )}
        {...props}
      >
        {isLoading && <Loader2 className="size-4 animate-spin" />}
        {children}
      </button>
    )
  }
)

Button.displayName = 'Button'
