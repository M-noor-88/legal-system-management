import { cn } from '@/lib/utils'

interface PageHeaderProps {
  title:      string
  subtitle?:  string
  icon?:      React.ReactNode
  actions?:   React.ReactNode
  className?: string
}

export function PageHeader({ title, subtitle, icon, actions, className }: PageHeaderProps) {
  return (
    <div className={cn('flex items-center justify-between bg-white border-b border-slate-200 px-6 py-4', className)}>
      <div className="flex items-center gap-3">
        {icon && (
          <div className="bg-[#111d3c]/10 p-2 rounded-lg text-[#111d3c]">
            {icon}
          </div>
        )}
        <div>
          <h1 className="text-xl font-semibold text-slate-900">{title}</h1>
          {subtitle && (
            <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
          )}
        </div>
      </div>
      {actions && (
        <div className="flex items-center gap-2">{actions}</div>
      )}
    </div>
  )
}
