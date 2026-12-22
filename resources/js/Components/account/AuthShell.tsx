import type { ReactNode } from 'react'
import { Head, usePage } from '@inertiajs/react'
import { motion } from 'framer-motion'
import { CircleCheck, Scale } from 'lucide-react'
import { cardVariants } from '@/lib/animations'
import { cn } from '@/lib/utils'
import type { PageProps } from '@/types/inertia'

export type AuthArea = 'staff' | 'portal'

/** Where each area's forms live — the two brokers never share a URL. */
export const AUTH_PATHS: Record<AuthArea, { login: string; forgot: string; reset: string }> = {
  staff:  { login: '/login',        forgot: '/forgot-password',        reset: '/reset-password' },
  portal: { login: '/portal/login', forgot: '/portal/forgot-password', reset: '/portal/reset-password' },
}

/**
 * The card a signed-out visitor sees on the «نسيت كلمة المرور» screens, in the
 * colours of the area's own sign-in page. These pages have no layout, hence no
 * toast: the flashed confirmation is printed inside the card instead.
 */
export function AuthShell({ area, title, subtitle, children, footer }: {
  area: AuthArea
  title: string
  subtitle: string
  children: ReactNode
  footer?: ReactNode
}) {
  const { flash } = usePage<PageProps>().props
  const portal = area === 'portal'

  return (
    <div
      dir="rtl"
      className={cn(
        'flex min-h-screen items-center justify-center p-4',
        portal ? 'bg-gradient-to-br from-navy-900 via-navy-800 to-navy-700' : 'bg-gradient-to-br from-navy-900 to-navy-800',
      )}
    >
      <Head title={title} />

      <motion.div variants={cardVariants} initial="initial" animate="animate" className="w-full max-w-md">
        <div className="overflow-hidden rounded-2xl bg-white shadow-2xl">
          <div className="bg-navy-900 px-8 py-8 text-center">
            <div className={cn(
              'mx-auto mb-4 grid size-16 place-items-center rounded-2xl',
              portal ? 'bg-gold-500 text-navy-900' : 'bg-gold-500/20 text-gold-500',
            )}>
              <Scale className="size-8" aria-hidden="true" />
            </div>
            <h1 className="text-2xl font-bold text-white">{title}</h1>
            <p className="mt-1 text-sm text-white/60">{subtitle}</p>
          </div>

          <div className="grid gap-5 px-8 py-8">
            {flash?.success && (
              <p role="status" className="flex items-start gap-2 rounded-lg border border-success/30 bg-success-soft px-3 py-2.5 text-[13px] text-success">
                <CircleCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                {flash.success}
              </p>
            )}
            {children}
          </div>
        </div>

        {footer && <p className="mt-6 text-center text-xs text-white/60">{footer}</p>}
      </motion.div>
    </div>
  )
}
