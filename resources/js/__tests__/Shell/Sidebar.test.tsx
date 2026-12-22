import { render, screen, fireEvent, within } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { usePage } from '@inertiajs/react'
import Sidebar from '@/Components/shared/Sidebar'

/**
 * The sidebar is permission-shaped (an item the user cannot open is not
 * rendered), keeps every item named in the icon rail, remembers folded groups,
 * and is unreachable by Tab while it is a closed drawer.
 */

function page(opts: { url?: string; permissions?: Record<string, 'all' | 'own'>; isSuper?: boolean; features?: Record<string, boolean> } = {}) {
  vi.mocked(usePage).mockReturnValue({
    props: {
      auth: { user: { id: 'u1', name: 'سلطان', email: 'a@b.sa', role: 'x', is_active: true, is_super: opts.isSuper ?? false, permissions: opts.permissions ?? {} } },
      flash: {}, features: opts.features ?? {}, unreadCount: 0,
    },
    url: opts.url ?? '/dashboard', component: 'Test', version: null, scrollRegions: [], rememberedState: {},
  } as unknown as ReturnType<typeof usePage>)
}

const noop = () => {}

function mount(props: Partial<React.ComponentProps<typeof Sidebar>> = {}) {
  return render(
    <Sidebar collapsed={false} isDesktop drawerOpen={false} onToggleCollapsed={noop} onCloseDrawer={noop} {...props} />,
  )
}

describe('Sidebar', () => {
  beforeEach(() => {
    window.localStorage.clear()
    window.sessionStorage.clear()
  })

  it('shows only the items the user may open', () => {
    page({ permissions: { 'cases.viewAny': 'all', 'hearings.viewAny': 'own' } })
    mount()

    const nav = screen.getByRole('navigation', { name: 'أقسام النظام' })
    expect(within(nav).getByRole('link', { name: 'القضايا' })).toHaveAttribute('href', '/cases')
    expect(within(nav).getByRole('link', { name: 'الجلسات' })).toBeInTheDocument()
    // Ungated items are always there…
    expect(within(nav).getByRole('link', { name: 'لوحة التحكم' })).toBeInTheDocument()
    expect(within(nav).getByRole('link', { name: 'تفضيلات الإشعارات' })).toBeInTheDocument()
    // …gated ones are not, and an empty group drops its heading.
    expect(within(nav).queryByRole('link', { name: 'الفواتير' })).not.toBeInTheDocument()
    expect(within(nav).queryByRole('button', { name: /المالية والتقارير/ })).not.toBeInTheDocument()
  })

  it('hides a module the office did not buy, even from the super account', () => {
    page({ isSuper: true, features: { advisory: false } })
    mount()

    expect(screen.queryByRole('link', { name: 'الشركات' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'الفواتير' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'الأدوار والصلاحيات' })).toHaveAttribute('href', '/roles')
  })

  it('marks the longest matching item as the current page', () => {
    page({ isSuper: true, url: '/settings/notifications' })
    mount()

    expect(screen.getByRole('link', { name: 'تفضيلات الإشعارات' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'الإعدادات' })).not.toHaveAttribute('aria-current')
  })

  it('marks a record page under its section', () => {
    page({ isSuper: true, url: '/cases/abc-123?tab=notes' })
    mount()
    expect(screen.getByRole('link', { name: 'القضايا' })).toHaveAttribute('aria-current', 'page')
  })

  it('folds a group and remembers it', () => {
    page({ isSuper: true })
    const { unmount } = mount()

    const header = screen.getByRole('button', { name: 'إدارة القضايا' })
    expect(header).toHaveAttribute('aria-expanded', 'true')
    fireEvent.click(header)
    expect(header).toHaveAttribute('aria-expanded', 'false')
    // A folded group is `hidden` — out of the page and out of the a11y tree.
    expect(screen.queryByRole('link', { name: 'القضايا' })).not.toBeInTheDocument()
    expect(window.localStorage.getItem('lcms.sidebar.group.litigation')).toBe('closed')

    unmount()
    mount()
    expect(screen.getByRole('button', { name: 'إدارة القضايا' })).toHaveAttribute('aria-expanded', 'false')
  })

  it('keeps every item named in the collapsed rail', () => {
    page({ isSuper: true })
    mount({ collapsed: true })

    // Labels become sr-only text, so the links keep their accessible names.
    expect(screen.getByRole('link', { name: 'القضايا' })).toBeInTheDocument()
    // Group headings turn into hairlines — no folding inside the rail.
    expect(screen.queryByRole('button', { name: 'إدارة القضايا' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'توسيع القائمة' })).toBeInTheDocument()
  })

  it('calls back to collapse and to close the drawer', () => {
    page({ isSuper: true })
    const onToggle = vi.fn()
    const { unmount } = mount({ onToggleCollapsed: onToggle })
    fireEvent.click(screen.getByRole('button', { name: 'طيّ القائمة' }))
    expect(onToggle).toHaveBeenCalledTimes(1)
    unmount()

    const onClose = vi.fn()
    mount({ isDesktop: false, drawerOpen: true, onCloseDrawer: onClose })
    fireEvent.click(screen.getByRole('button', { name: 'إغلاق القائمة' }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('is inert while it is a closed drawer', () => {
    page({ isSuper: true })
    const { container, rerender } = render(
      <Sidebar collapsed={false} isDesktop={false} drawerOpen={false} onToggleCollapsed={noop} onCloseDrawer={noop} />,
    )
    expect(container.querySelector('aside')).toHaveAttribute('inert')

    rerender(<Sidebar collapsed={false} isDesktop={false} drawerOpen onToggleCollapsed={noop} onCloseDrawer={noop} />)
    expect(container.querySelector('aside')).not.toHaveAttribute('inert')
  })
})
