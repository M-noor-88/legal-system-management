import { Link, usePage } from '@inertiajs/react'
import { Building2, Bell, History, Shield } from 'lucide-react'
import { cn } from '@/lib/utils'
import { usePermissions } from '@/lib/permissions'
import type { PageProps } from '@/types/inertia'

const TABS = [
  { href: '/settings',               label: 'إعدادات المكتب',   icon: Building2, permission: 'settings.office' },
  { href: '/roles',                  label: 'الأدوار والصلاحيات', icon: Shield,    permission: 'roles.manage' },
  { href: '/settings/notifications', label: 'الإشعارات',        icon: Bell,      permission: null },
  { href: '/settings/audit',         label: 'سجل النشاط',       icon: History,   permission: 'settings.audit' },
]

/** Sub-navigation shared across the settings / admin pages. */
export function SettingsTabs() {
  const page = usePage<PageProps>()
  const { can } = usePermissions()
  const path = page.url.split('?')[0]
  const tabs = TABS.filter((t) => t.permission === null || can(t.permission))

  return (
    <div className="mb-6 flex flex-wrap gap-1.5 border-b border-[#e3e8f0]">
      {tabs.map((t) => {
        const Icon = t.icon
        const active = path === t.href
        return (
          <Link
            key={t.href}
            href={t.href}
            className={cn(
              'inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-[13.5px] font-semibold transition-colors',
              active
                ? 'border-[#c9a227] text-[#1e2f54]'
                : 'border-transparent text-[#8a94a6] hover:border-[#cfd6e2] hover:text-[#1e2f54]',
            )}
          >
            <Icon className="size-4" />
            {t.label}
          </Link>
        )
      })}
    </div>
  )
}
