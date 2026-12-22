import { Link, usePage } from '@inertiajs/react'
import {
  Bell, ChevronDown, ChevronLeft, KeyRound, LogOut, Menu, PanelRightClose, PanelRightOpen, Plus, Search, UserRound,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { usePermissions } from '@/lib/permissions'
import { CREATE_ACTIONS, locate } from '@/config/navigation'
import { NotificationBell } from '@/Components/shared/NotificationBell'
import { PageGuide } from '@/Components/shared/PageGuide'
import { Dropdown, MENU_ITEM_CLASS } from '@/Components/shell/Dropdown'
import type { PageProps } from '@/types/inertia'

const ICON_BUTTON =
  'relative grid size-[38px] shrink-0 place-items-center rounded-[10px] text-muted transition-colors ' +
  'hover:bg-navy-50 hover:text-navy-800 aria-expanded:bg-navy-50 aria-expanded:text-navy-800 ' +
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-500/70'

interface AppHeaderProps {
  isDesktop: boolean
  sidebarCollapsed: boolean
  drawerOpen: boolean
  onToggleSidebar: () => void
  onOpenSearch: () => void
  /** Optional page title for the last crumb (AppLayout's `title` prop). */
  title?: string
}

/**
 * The staff header — the same on every page.
 *
 *  start │ sidebar toggle · location (section › page)
 *  centre│ search (Ctrl K)
 *  end   │ «إنشاء» · page guide · notifications · account
 *
 * Its bottom edge carries the letterhead double rule (`app-header-rule`).
 */
export function AppHeader({ isDesktop, sidebarCollapsed, drawerOpen, onToggleSidebar, onOpenSearch, title }: AppHeaderProps) {
  const page = usePage<PageProps>()
  const { auth, unreadCount } = page.props
  const { can } = usePermissions()
  const user = auth.user

  const where = locate(page.url)
  const creates = CREATE_ACTIONS.filter((a) => a.permissions.every((p) => can(p)))

  const toggleLabel = isDesktop
    ? (sidebarCollapsed ? 'توسيع القائمة الجانبية' : 'طيّ القائمة الجانبية')
    : (drawerOpen ? 'إغلاق القائمة' : 'فتح القائمة')

  const ToggleIcon = !isDesktop ? Menu : sidebarCollapsed ? PanelRightOpen : PanelRightClose

  return (
    <header className="app-header-rule sticky top-0 z-30 flex h-[60px] shrink-0 items-center gap-3 border-b border-line bg-white px-3 sm:px-5">
      {/* Start: toggle + location */}
      <div className="flex min-w-0 items-center gap-2.5">
        <button
          type="button"
          onClick={onToggleSidebar}
          aria-label={toggleLabel}
          aria-controls="app-sidebar"
          aria-expanded={isDesktop ? !sidebarCollapsed : drawerOpen}
          className={ICON_BUTTON}
        >
          <ToggleIcon className="size-[18px]" aria-hidden="true" />
        </button>

        <nav aria-label="موقعك في النظام" className="hidden min-w-0 items-center gap-1 text-[13px] text-muted md:flex">
          {where && where.group.key !== 'home' && (
            <>
              <span className="truncate">{where.group.label}</span>
              <ChevronLeft className="size-3.5 shrink-0 text-faint" aria-hidden="true" />
            </>
          )}
          {where ? (
            (title || page.url.split('?')[0] !== where.item.href) ? (
              <>
                <Link href={where.item.href} className="truncate rounded transition-colors hover:text-navy-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-500/70">
                  {where.item.label}
                </Link>
                {title && (
                  <>
                    <ChevronLeft className="size-3.5 shrink-0 text-faint" aria-hidden="true" />
                    <span aria-current="page" className="truncate font-bold text-ink">{title}</span>
                  </>
                )}
              </>
            ) : (
              <span aria-current="page" className="truncate font-bold text-ink">{where.item.label}</span>
            )
          ) : title ? (
            <span aria-current="page" className="truncate font-bold text-ink">{title}</span>
          ) : null}
        </nav>
      </div>

      {/* Centre: search */}
      <div className="flex min-w-0 flex-1 justify-end sm:justify-center">
        <button
          type="button"
          onClick={onOpenSearch}
          aria-label="البحث في النظام"
          aria-keyshortcuts="Control+K"
          className={cn(
            'hidden h-[38px] w-full max-w-[520px] items-center gap-2.5 rounded-[10px] border border-line bg-surface-2 px-3 text-[13px] text-subtle transition-colors sm:flex',
            'hover:border-[#cfd6e2] hover:bg-white hover:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-500/70',
          )}
        >
          <Search className="size-4 shrink-0" aria-hidden="true" />
          <span className="min-w-0 flex-1 truncate text-start">ابحث برقم قضية، اسم عميل، رقم فاتورة أو طلب…</span>
          <kbd dir="ltr" className="shrink-0 rounded-[5px] border border-b-2 border-line bg-white px-1.5 font-mono text-[10.5px] leading-4 text-muted">Ctrl K</kbd>
        </button>
        <button type="button" onClick={onOpenSearch} aria-label="البحث في النظام" className={cn(ICON_BUTTON, 'sm:hidden')}>
          <Search className="size-[18px]" aria-hidden="true" />
        </button>
      </div>

      {/* End: create · guide · bell · account */}
      <div className="flex shrink-0 items-center gap-1.5">
        {creates.length > 0 && (
          <Dropdown
            label="إنشاء سجل جديد"
            triggerClassName={cn(
              'inline-flex h-9 items-center justify-center gap-1.5 rounded-[9px] bg-navy-800 px-3 text-[13px] font-bold text-white transition-colors',
              'hover:bg-navy-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-500/70 focus-visible:ring-offset-2',
            )}
            trigger={<><Plus className="size-4" aria-hidden="true" /><span className="hidden sm:inline">إنشاء</span></>}
            panelClassName="w-[230px] p-1.5"
          >
            {(close) => (
              <>
                {creates.map((a, i) => {
                  const Icon = a.icon
                  const newGroup = i > 0 && creates[i - 1].group !== a.group
                  return (
                    <div key={a.key}>
                      {newGroup && <div role="separator" className="mx-1 my-1.5 h-px bg-line-2" />}
                      <Link href={a.href} role="menuitem" onClick={close} className={MENU_ITEM_CLASS}>
                        <Icon className="size-4 shrink-0 text-subtle" aria-hidden="true" />
                        {a.label}
                      </Link>
                    </div>
                  )
                })}
              </>
            )}
          </Dropdown>
        )}

        <span aria-hidden="true" className="mx-1 hidden h-6 w-px bg-line sm:block" />

        <PageGuide variant="header" />

        <NotificationBell initialUnread={unreadCount ?? 0} userId={user?.id ?? 'anon'} />

        {user && (
          <Dropdown
            label={`حساب ${user.name}`}
            triggerClassName={cn(
              'flex h-11 items-center gap-2.5 rounded-xl border border-transparent p-[3px] transition-colors md:pe-2.5',
              'hover:border-line hover:bg-surface-2 aria-expanded:border-line aria-expanded:bg-surface-2',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-500/70',
            )}
            trigger={
              <>
                <span aria-hidden="true" className="grid size-[34px] shrink-0 place-items-center rounded-full bg-navy-800 text-[14px] font-extrabold text-white">
                  {user.name?.trim().charAt(0) || '؟'}
                </span>
                <span className="hidden text-start leading-tight md:block">
                  <span className="block max-w-[180px] truncate text-[13px] font-bold text-ink">{user.name}</span>
                  <span className="block text-[11.5px] font-semibold text-gold-700">{user.role_label ?? ''}</span>
                </span>
                <ChevronDown className="hidden size-3.5 text-faint md:block" aria-hidden="true" />
              </>
            }
            panelClassName="w-[256px] p-1.5"
          >
            {(close) => (
              <>
                <div className="mb-1.5 border-b border-line-2 px-2.5 pb-2.5 pt-1.5">
                  <div className="truncate text-[13.5px] font-bold text-ink">{user.name}</div>
                  <div dir="ltr" className="truncate text-end text-[12px] text-subtle">{user.email}</div>
                </div>
                <Link href="/account" role="menuitem" onClick={close} className={MENU_ITEM_CLASS}>
                  <UserRound className="size-4 shrink-0 text-subtle" aria-hidden="true" />
                  حسابي
                </Link>
                <Link href="/account#acc-pw-h" role="menuitem" onClick={close} className={MENU_ITEM_CLASS}>
                  <KeyRound className="size-4 shrink-0 text-subtle" aria-hidden="true" />
                  تغيير كلمة المرور
                </Link>
                <Link href="/settings/notifications" role="menuitem" onClick={close} className={MENU_ITEM_CLASS}>
                  <Bell className="size-4 shrink-0 text-subtle" aria-hidden="true" />
                  تفضيلات الإشعارات
                </Link>
                <div role="separator" className="mx-1 my-1.5 h-px bg-line-2" />
                <Link
                  href="/logout"
                  method="post"
                  as="button"
                  role="menuitem"
                  className={cn(MENU_ITEM_CLASS, 'text-danger hover:bg-danger-soft hover:text-danger focus-visible:bg-danger-soft focus-visible:text-danger')}
                >
                  <LogOut className="size-4 shrink-0" aria-hidden="true" />
                  تسجيل الخروج
                </Link>
              </>
            )}
          </Dropdown>
        )}
      </div>
    </header>
  )
}
