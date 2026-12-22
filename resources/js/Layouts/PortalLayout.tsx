import { type ReactNode } from 'react'
import { Link, usePage } from '@inertiajs/react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Scale, LayoutDashboard, Gavel, Receipt, FileText, FileCheck, LogOut, BellRing,
  Briefcase, FileSignature, CalendarClock, UserRound, type LucideIcon,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useFeatures } from '@/lib/features'
import { pageVariants } from '@/lib/animations'
import { useFlashToast } from '@/lib/useFlashToast'
import { PortalNotificationBell } from '@/Components/portal/PortalNotificationBell'
import { PageGuide } from '@/Components/shared/PageGuide'
import type { PageProps } from '@inertiajs/core'

interface PortalLayoutProps {
  children: ReactNode
  title?: string
}

// `feature` names the sellable module an item belongs to; an item without one
// is part of every deployment. This is the portal's ONLY gate — unlike the
// staff sidebar it has no permission map to filter on, so without it a client
// whose office never bought the advisory module would see three links that 404.
const PORTAL_NAV: { label: string; href: string; icon: LucideIcon; feature?: string }[] = [
  { label: 'الرئيسية',  href: '/portal/dashboard', icon: LayoutDashboard },
  { label: 'القضايا',   href: '/portal/cases',     icon: Scale },
  { label: 'الجلسات',   href: '/portal/hearings',  icon: Gavel },
  // Shown to individuals as well as companies: an individual client submits
  // requests too (S4). What gates it is the module, not the client type.
  { label: 'الطلبات القانونية', href: '/portal/requests', icon: Briefcase, feature: 'advisory' },
  { label: 'الفواتير',  href: '/portal/invoices',  icon: Receipt },
  // «عقود الأتعاب» (was «العقود») — renamed in S6 for the same reason D-16
  // renamed it on the office side: the company now sees TWO kinds of contract
  // here, its own and the firm's, and one label reading «العقود» would be
  // ambiguous exactly where it matters.
  { label: 'عقود الأتعاب', href: '/portal/contracts', icon: FileCheck },
  // A distinct path, not a nested one: the nav highlights by `startsWith`, so
  // `/portal/contracts/...` would light up both items at once.
  { label: 'عقود الشركة',  href: '/portal/company-contracts', icon: FileSignature, feature: 'advisory' },
  { label: 'الالتزامات',   href: '/portal/obligations',       icon: CalendarClock, feature: 'advisory' },
  { label: 'المستندات', href: '/portal/documents', icon: FileText },
  { label: 'إعدادات الإشعارات', href: '/portal/settings/notifications', icon: BellRing },
  { label: 'حسابي', href: '/portal/account', icon: UserRound },
]

const DOTS = {
  backgroundImage: 'radial-gradient(circle at 1px 1px, rgba(22,35,63,0.025) 1px, transparent 0)',
  backgroundSize: '22px 22px',
}

export default function PortalLayout({ children, title }: PortalLayoutProps) {
  // The notification list is no longer shared on every response — the bell
  // fetches it from /portal/notifications when it opens.
  const page = usePage<PageProps>()
  const { url } = page
  const { auth, unreadCount } = page.props
  const client = auth?.client ?? null
  const { enabled } = useFeatures()
  const navItems = PORTAL_NAV.filter((item) => !item.feature || enabled(item.feature))

  useFlashToast()

  return (
    <div className="flex min-h-screen bg-slate-50" dir="rtl">
      {/* Sidebar */}
      <aside className="flex w-60 shrink-0 flex-col bg-gradient-to-b from-[#16233f] to-[#111d3c] text-white">
        <div className="flex h-16 items-center gap-2.5 border-b border-white/10 px-5">
          <span className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-[#dbb84e] to-[#b8902a] text-[#16233f] shadow-[0_6px_16px_rgba(201,162,39,0.4)]">
            <Scale className="size-[18px]" />
          </span>
          <div className="leading-tight">
            <div className="text-sm font-bold text-white">بوابة العميل</div>
            <div className="text-[11px] text-white/50">متابعة قضاياك وفواتيرك</div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-4">
          {navItems.map((item) => {
            const Icon = item.icon
            const isActive = url.startsWith(item.href)
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors',
                  isActive ? 'bg-white/10 font-semibold text-white' : 'text-white/60 hover:bg-white/5 hover:text-white',
                )}
              >
                {isActive && <span className="absolute right-0 top-1/2 h-6 w-0.5 -translate-y-1/2 rounded-l bg-[#c9a227]" />}
                <Icon className={cn('size-[18px] shrink-0', isActive && 'text-[#c9a227]')} />
                {item.label}
              </Link>
            )
          })}
        </nav>

        <div className="border-t border-white/10 p-4">
          <Link
            href="/portal/logout"
            method="post"
            as="button"
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs text-white/50 transition-colors hover:bg-white/5 hover:text-white"
          >
            <LogOut className="size-4" />
            تسجيل الخروج
          </Link>
        </div>
      </aside>

      {/* Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/85 px-6 shadow-[0_1px_3px_rgba(22,35,63,0.06)] backdrop-blur-md">
          {title ? <h1 className="text-lg font-bold text-[#1e2f54]">{title}</h1> : <span />}
          <div className="flex items-center gap-3">
            <PortalNotificationBell initialUnread={unreadCount ?? 0} clientId={client?.id ?? 'anon'} />
            <div className="flex items-center gap-2.5 rounded-full border border-slate-200 bg-[#fafbfd] p-1 pe-3 transition-colors hover:border-[#dbb84e]">
              <div className="grid size-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#27406f] to-[#34528a] text-sm font-bold text-white ring-1 ring-inset ring-white/10">
                {client?.name?.charAt(0) ?? '؟'}
              </div>
              <div className="hidden text-start leading-tight sm:block">
                <div className="text-[13px] font-bold text-[#1c2434]">{client?.name ?? 'عميل'}</div>
                <div className="text-[11px] font-semibold text-[#b8902a]">عميل</div>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1" style={DOTS}>
          <AnimatePresence mode="wait">
            {/* pb-16, not p-6's 24px: the floating «دليل الصفحة» button sits
                ~40px up from the viewport floor, and a pager scrolled to the
                very bottom would otherwise end up underneath it. The staff side
                gets the same clearance from PageShell's own pb-12. */}
            <motion.div key={url} variants={pageVariants} initial="initial" animate="animate" exit="exit" className="p-6 pb-16">
              {children}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      <PageGuide />
    </div>
  )
}
