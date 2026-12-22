import { cn } from '@/lib/utils'
import { Button } from './Button'

interface EmptyStateProps {
  icon:        React.ReactNode
  title:       string
  description: string
  action?:     { label: string; onClick: () => void }
  className?:  string
}

export function EmptyState({ icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div className={cn('flex flex-col items-center justify-center py-16 text-center', className)}>
      <div className="bg-slate-100 rounded-full p-4 mb-4 text-slate-400">
        {icon}
      </div>
      <h3 className="text-base font-medium text-slate-700 mb-1">{title}</h3>
      <p className="text-sm text-slate-500 mb-5 max-w-xs">{description}</p>
      {action && (
        <Button onClick={action.onClick} size="sm">
          {action.label}
        </Button>
      )}
    </div>
  )
}
