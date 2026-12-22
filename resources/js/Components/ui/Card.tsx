import { cn } from '@/lib/utils'

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  hover?: boolean
  topAccent?: 'primary' | 'gold' | 'success' | 'error' | 'warning'
}

const accentColors = {
  primary: 'border-t-[#111d3c]',
  gold:    'border-t-[#c9a227]',
  success: 'border-t-emerald-500',
  error:   'border-t-rose-500',
  warning: 'border-t-amber-500',
}

export function Card({ className, hover, topAccent, children, ...props }: CardProps) {
  return (
    <div
      className={cn(
        'bg-white border border-slate-200 rounded-lg shadow-sm p-5',
        hover && 'hover:shadow-md hover:border-slate-300 transition-all duration-200 cursor-pointer',
        topAccent && `border-t-2 ${accentColors[topAccent]}`,
        className,
      )}
      {...props}
    >
      {children}
    </div>
  )
}

export function CardHeader({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('flex items-center justify-between mb-4', className)} {...props}>
      {children}
    </div>
  )
}

export function CardTitle({ className, children, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h3 className={cn('text-base font-semibold text-slate-900', className)} {...props}>
      {children}
    </h3>
  )
}
