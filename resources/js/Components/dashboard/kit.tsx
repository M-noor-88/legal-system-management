import type { ReactNode } from 'react'
import { Link } from '@inertiajs/react'
import { ChevronLeft } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { Tone } from './types'

/**
 * Dashboard primitives — one card, one header, one pill, one empty block — so
 * every section reads as the same system. Two card weights only: `primary`
 * (bordered + soft shadow) for what needs action, `soft` (border only) for
 * supporting figures.
 */

export const TONE: Record<Tone | 'gold' | 'navy', string> = {
  success: 'bg-success-soft text-success',
  warning: 'bg-warning-soft text-warning',
  danger:  'bg-danger-soft text-danger',
  info:    'bg-info-soft text-info',
  neutral: 'bg-line-2 text-ink-2',
  gold:    'bg-gold-50 text-gold-700',
  navy:    'bg-navy-50 text-navy-700',
}

export function Card({ children, weight = 'primary', className, labelledBy }: {
  children: ReactNode
  weight?: 'primary' | 'soft'
  className?: string
  labelledBy?: string
}) {
  return (
    <section
      aria-labelledby={labelledBy}
      className={cn(
        'flex min-w-0 flex-col rounded-xl border border-line bg-white',
        weight === 'primary' && 'shadow-card',
        className,
      )}
    >
      {children}
    </section>
  )
}

export function CardHead({ id, icon, tone = 'navy', title, subtitle, children }: {
  id: string
  icon: ReactNode
  tone?: Tone | 'gold' | 'navy'
  title: ReactNode
  subtitle?: ReactNode
  children?: ReactNode
}) {
  return (
    <div className="flex min-h-[54px] flex-wrap items-center gap-x-2.5 gap-y-2 border-b border-line-2 px-4 py-3">
      <span aria-hidden="true" className={cn('grid size-7 shrink-0 place-items-center rounded-lg', TONE[tone])}>{icon}</span>
      <div className="min-w-0">
        <h2 id={id} className="text-[14.5px] font-bold text-navy-900">{title}</h2>
        {subtitle && <p className="text-[12px] text-subtle">{subtitle}</p>}
      </div>
      {children && <div className="ms-auto flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  )
}

/** A text link with a trailing chevron — «كل القضايا ‹». */
export function MoreLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-1 rounded text-[12.5px] font-bold text-navy-700 transition-colors hover:text-gold-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-500/70"
    >
      {children}
      <ChevronLeft className="size-3.5" aria-hidden="true" />
    </Link>
  )
}

export function Pill({ tone, children, dot = true }: { tone: Tone | 'gold' | 'navy'; children: ReactNode; dot?: boolean }) {
  return (
    <span className={cn('inline-flex h-[22px] items-center gap-1.5 whitespace-nowrap rounded-full px-2 text-[11.5px] font-bold', TONE[tone])}>
      {dot && <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />}
      {children}
    </span>
  )
}

const CODE = 'inline-block shrink-0 whitespace-nowrap rounded-[5px] border border-line bg-navy-25 px-1.5 font-mono text-[11.5px] font-semibold leading-[18px] text-navy-800'

/** A record number — case, invoice, request, contract — always LTR and monospace; a link when given `href`. */
export function Code({ children, href }: { children: ReactNode; href?: string | null }) {
  if (href) {
    return (
      <Link
        href={href}
        dir="ltr"
        className={cn(CODE, 'transition-colors hover:border-gold-500 hover:bg-gold-50 hover:text-gold-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-500/70')}
      >
        {children}
      </Link>
    )
  }

  return <span dir="ltr" className={CODE}>{children}</span>
}

/** A person's initial on a navy-50 disc — `md` for list rows, `sm` inline beside a name. */
export function Initial({ name, size = 'sm' }: { name?: string | null; size?: 'sm' | 'md' }) {
  return (
    <span aria-hidden="true" className={cn(
      'grid shrink-0 place-items-center rounded-full border border-navy-100 bg-navy-50 font-bold text-navy-800',
      size === 'md' ? 'size-[30px] text-[12px]' : 'size-6 text-[11px]',
    )}>
      {name?.trim().charAt(0) || '؟'}
    </span>
  )
}

export function EmptyBlock({ icon, title, children, action }: {
  icon: ReactNode
  title: string
  children?: ReactNode
  action?: { label: string; href: string } | null
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-1.5 px-5 py-7 text-center">
      <span aria-hidden="true" className="mb-1 grid size-11 place-items-center rounded-xl border border-gold-100 bg-gold-50 text-gold-700">{icon}</span>
      <p className="text-[14px] font-bold text-navy-900">{title}</p>
      {children && <p className="max-w-[380px] text-[12.5px] text-muted">{children}</p>}
      {action && (
        <Link
          href={action.href}
          className="mt-1.5 inline-flex h-[30px] items-center rounded-lg border border-line bg-white px-2.5 text-[12.5px] font-semibold text-navy-800 transition-colors hover:border-[#cfd6e2] hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-500/70"
        >
          {action.label}
        </Link>
      )}
    </div>
  )
}

/** A compact ghost button-link for row actions. */
export function RowAction({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex h-[30px] shrink-0 items-center whitespace-nowrap rounded-lg border border-line bg-white px-2.5 text-[12.5px] font-semibold text-navy-800 transition-colors hover:border-[#cfd6e2] hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-500/70"
    >
      {children}
    </Link>
  )
}

/** Riyal amount: «21,150.00 ر.س», the number isolated LTR. */
export function Riyal({ value, className }: { value: string; className?: string }) {
  return (
    <span className={className}>
      <span dir="ltr" className="tabular-nums">{value}</span>
      <span className="ms-1 text-[0.8em] font-bold text-subtle">ر.س</span>
    </span>
  )
}
