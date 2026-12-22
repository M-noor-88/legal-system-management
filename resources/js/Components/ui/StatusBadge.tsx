import { cn } from '@/lib/utils'

interface StatusConfig {
  label:     string
  className: string
  dot:       string
}

const statusConfig: Record<string, StatusConfig> = {
  // Case statuses
  new:       { label: 'جديدة',   className: 'bg-slate-100 text-slate-700',     dot: 'bg-slate-400' },
  active:    { label: 'نشطة',    className: 'bg-blue-50 text-blue-700',         dot: 'bg-blue-500' },
  suspended: { label: 'معلّقة',  className: 'bg-amber-50 text-amber-700',       dot: 'bg-amber-500' },
  completed: { label: 'مكتملة',  className: 'bg-emerald-50 text-emerald-700',   dot: 'bg-emerald-500' },
  closed:    { label: 'مغلقة',   className: 'bg-slate-100 text-slate-500',      dot: 'bg-slate-400' },

  // Client statuses
  inactive:  { label: 'غير نشط', className: 'bg-slate-100 text-slate-500',     dot: 'bg-slate-400' },

  // Invoice statuses
  draft:          { label: 'مسودة',         className: 'bg-slate-100 text-slate-600',    dot: 'bg-slate-400' },
  sent:           { label: 'مرسلة',         className: 'bg-blue-50 text-blue-700',       dot: 'bg-blue-500' },
  partially_paid: { label: 'مدفوعة جزئياً', className: 'bg-amber-50 text-amber-700',    dot: 'bg-amber-500' },
  paid:           { label: 'مدفوعة',        className: 'bg-emerald-50 text-emerald-700', dot: 'bg-emerald-500' },
  overdue:        { label: 'متأخرة',        className: 'bg-rose-50 text-rose-700',       dot: 'bg-rose-500' },
  cancelled:      { label: 'ملغى',          className: 'bg-slate-100 text-slate-500',    dot: 'bg-slate-400' },

  // Contract statuses
  pending_approval: { label: 'بانتظار الموافقة', className: 'bg-amber-50 text-amber-700', dot: 'bg-amber-500' },
  rejected:         { label: 'مرفوض',            className: 'bg-rose-50 text-rose-700',   dot: 'bg-rose-500' },

  // Task statuses
  pending:     { label: 'معلّق',       className: 'bg-slate-100 text-slate-600',  dot: 'bg-slate-400' },
  in_progress: { label: 'قيد التنفيذ', className: 'bg-blue-50 text-blue-700',     dot: 'bg-blue-500' },

  // Hearing statuses
  scheduled:  { label: 'مجدولة', className: 'bg-blue-50 text-blue-700',   dot: 'bg-blue-500' },

  // Priority
  high:   { label: 'عالية',   className: 'bg-rose-50 text-rose-700',    dot: 'bg-rose-500' },
  medium: { label: 'متوسطة',  className: 'bg-amber-50 text-amber-700',  dot: 'bg-amber-500' },
  low:    { label: 'منخفضة',  className: 'bg-slate-100 text-slate-600', dot: 'bg-slate-400' },
}

interface StatusBadgeProps {
  status:    string
  className?: string
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const config = statusConfig[status] ?? {
    label: status,
    className: 'bg-slate-100 text-slate-600',
    dot: 'bg-slate-400',
  }

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium',
        config.className,
        className,
      )}
    >
      <span className={cn('size-1.5 rounded-full flex-shrink-0', config.dot)} />
      {config.label}
    </span>
  )
}
