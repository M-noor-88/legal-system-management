import { type ReactNode } from 'react'
import { motion } from 'framer-motion'
import { cn } from '@/lib/utils'

/**
 * Lightweight, dependency-free SVG charts in the system's navy/gold palette.
 * Built to sit inside DetailKit cards on the dashboard and report pages.
 */

export const CHART_COLORS = [
  '#1e2f54', '#c9a227', '#2f76c4', '#1f9d6b', '#d39400',
  '#7c5cd6', '#d24a4a', '#27406f', '#b8902a', '#5b6677',
]

export const colorAt = (i: number): string => CHART_COLORS[i % CHART_COLORS.length]

export interface Slice {
  label: string
  value: number
  color?: string
}

/* ── Donut ─────────────────────────────────────────────────────────────────── */
export function DonutChart({
  data, size = 168, thickness = 22, centerValue, centerLabel,
}: {
  data: Slice[]
  size?: number
  thickness?: number
  centerValue?: ReactNode
  centerLabel?: ReactNode
}) {
  const total = data.reduce((s, d) => s + d.value, 0)
  const radius = (size - thickness) / 2
  const circ = 2 * Math.PI * radius
  let offset = 0

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <g transform={`rotate(-90 ${size / 2} ${size / 2})`}>
          <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="#eef1f6" strokeWidth={thickness} />
          {total > 0 && data.map((d, i) => {
            const len = (d.value / total) * circ
            const seg = (
              <motion.circle
                key={i}
                cx={size / 2} cy={size / 2} r={radius}
                fill="none" stroke={d.color ?? colorAt(i)} strokeWidth={thickness}
                strokeDasharray={`${len} ${circ - len}`}
                initial={{ strokeDashoffset: -offset - len }}
                animate={{ strokeDashoffset: -offset }}
                transition={{ duration: 0.6, ease: 'easeOut', delay: i * 0.06 }}
              />
            )
            offset += len
            return seg
          })}
        </g>
      </svg>
      {(centerValue !== undefined || centerLabel !== undefined) && (
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          {centerValue !== undefined && <div className="text-[22px] font-extrabold leading-none text-[#16233f]">{centerValue}</div>}
          {centerLabel !== undefined && <div className="mt-1 text-[11.5px] text-[#8a94a6]">{centerLabel}</div>}
        </div>
      )}
    </div>
  )
}

/* ── Legend ────────────────────────────────────────────────────────────────── */
export function ChartLegend({ data, total }: { data: Slice[]; total?: number }) {
  const sum = total ?? data.reduce((s, d) => s + d.value, 0)
  return (
    <ul className="flex-1 space-y-2.5">
      {data.map((d, i) => (
        <li key={i} className="flex items-center justify-between gap-3 text-[13px]">
          <span className="flex min-w-0 items-center gap-2">
            <span className="size-2.5 shrink-0 rounded-full" style={{ background: d.color ?? colorAt(i) }} />
            <span className="truncate text-[#5b6677]">{d.label}</span>
          </span>
          {/* Isolated LTR with a separator: set side by side inside Arabic
              text, the count and the share merged into one run («3» + «25%»
              rendered as «325%»). */}
          <span dir="ltr" className="shrink-0 font-bold text-[#1c2434] tabular-nums">
            {d.value.toLocaleString('en-US')}
            {sum > 0 && <span className="text-[11px] font-medium text-[#6b7486]"> · {Math.round((d.value / sum) * 100)}%</span>}
          </span>
        </li>
      ))}
    </ul>
  )
}

/* ── Horizontal bar list ─────────────────────────────────────────────────────── */
export function BarList({ data, formatValue }: { data: Slice[]; formatValue?: (v: number) => string }) {
  const max = Math.max(...data.map((d) => d.value), 1)
  return (
    <div className="space-y-3.5">
      {data.map((d, i) => (
        <div key={i}>
          <div className="mb-1.5 flex items-center justify-between text-[13px]">
            <span className="truncate text-[#5b6677]">{d.label}</span>
            <span className="font-bold text-[#1c2434] tabular-nums">{formatValue ? formatValue(d.value) : d.value.toLocaleString('en-US')}</span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-[#eef1f6]">
            <motion.div
              className="h-full rounded-full"
              style={{ background: d.color ?? colorAt(i) }}
              initial={{ width: 0 }}
              animate={{ width: `${(d.value / max) * 100}%` }}
              transition={{ duration: 0.6, ease: 'easeOut', delay: i * 0.05 }}
            />
          </div>
        </div>
      ))}
    </div>
  )
}

/* ── Area / trend chart ──────────────────────────────────────────────────────── */
export function AreaChart({
  data, height = 150, color = '#1e2f54', formatValue,
}: {
  data: { label: string; value: number }[]
  height?: number
  color?: string
  formatValue?: (v: number) => string
}) {
  if (data.length === 0) {
    return <div className="grid h-[150px] place-items-center text-sm text-[#8a94a6]">لا توجد بيانات</div>
  }

  const W = 100
  const H = 40
  const max = Math.max(...data.map((d) => d.value), 1)
  const n = data.length
  const x = (i: number) => (n === 1 ? W / 2 : (i / (n - 1)) * W)
  const y = (v: number) => H - (v / max) * (H - 4) - 2

  const line = data.map((d, i) => `${x(i)},${y(d.value)}`).join(' ')
  const area = `0,${H} ${line} ${W},${H}`
  const peak = data.reduce((m, d) => Math.max(m, d.value), 0)

  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" width="100%" height={height} className="overflow-visible">
        <defs>
          <linearGradient id="areaFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.22" />
            <stop offset="100%" stopColor={color} stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <motion.polygon
          points={area} fill="url(#areaFill)"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.5 }}
        />
        <motion.polyline
          points={line} fill="none" stroke={color} strokeWidth={0.8}
          strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke"
          initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.8, ease: 'easeOut' }}
        />
        {data.map((d, i) => (
          <circle key={i} cx={x(i)} cy={y(d.value)} r={d.value === peak && peak > 0 ? 1.4 : 1} fill="#fff" stroke={color} strokeWidth={0.7} vectorEffect="non-scaling-stroke" />
        ))}
      </svg>
      <div className="mt-2 flex justify-between">
        {data.map((d, i) => (
          <div key={i} className={cn('text-center text-[10.5px] text-[#8a94a6]', n > 8 && 'hidden sm:block')}>{d.label}</div>
        ))}
      </div>
      {formatValue && peak > 0 && (
        <div className="mt-1 text-center text-[11px] text-[#8a94a6]">الذروة: <span className="font-bold text-[#1c2434]">{formatValue(peak)}</span></div>
      )}
    </div>
  )
}
