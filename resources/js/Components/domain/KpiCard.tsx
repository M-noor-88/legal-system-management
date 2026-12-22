import { TrendingUp, TrendingDown } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Card } from '@/Components/ui/Card'

type KpiColor = 'primary' | 'gold' | 'success' | 'warning' | 'error'

interface KpiCardProps {
  title:   string
  value:   string | number
  icon:    React.ReactNode
  trend?:  { value: number; label: string }
  color?:  KpiColor
}

const colorMap: Record<KpiColor, string> = {
  primary: 'text-[#111d3c]',
  gold:    'text-[#c9a227]',
  success: 'text-emerald-600',
  warning: 'text-amber-600',
  error:   'text-rose-600',
}

export function KpiCard({ title, value, icon, trend, color = 'primary' }: KpiCardProps) {
  const isPositive = trend && trend.value >= 0

  return (
    <Card topAccent={color} className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <div className={cn('p-2 rounded-lg bg-slate-100', colorMap[color])}>
          {icon}
        </div>
        {trend && (
          <div className={cn('flex items-center gap-1 text-xs font-medium', isPositive ? 'text-emerald-600' : 'text-rose-600')}>
            {isPositive ? <TrendingUp className="size-3" /> : <TrendingDown className="size-3" />}
            <span>{Math.abs(trend.value)}%</span>
          </div>
        )}
      </div>
      <div>
        <p className={cn('text-3xl font-bold tabular-nums', colorMap[color])} dir="ltr">
          {typeof value === 'number' ? value.toLocaleString('en') : value}
        </p>
        <p className="text-xs text-slate-500 mt-1">{title}</p>
        {trend && (
          <p className="text-[10px] text-slate-400 mt-0.5">{trend.label}</p>
        )}
      </div>
    </Card>
  )
}
