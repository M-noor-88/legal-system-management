import { render, screen, fireEvent, within } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { usePage } from '@inertiajs/react'
import AppLayout from '@/Layouts/AppLayout'

/**
 * The staff shell: header actions follow permissions, and the global keys —
 * Ctrl+K and «/» open the search, «[» folds the sidebar, none of them while the
 * user is typing.
 */

function page(permissions: Record<string, 'all' | 'own'> = {}, extra: Record<string, unknown> = {}) {
  vi.mocked(usePage).mockReturnValue({
    props: {
      auth: { user: { id: 'u1', name: 'هند بنت محمد', email: 'hind@office.sa', role: 'custom_role', role_label: 'استقبال', is_active: true, is_super: false, permissions, ...extra } },
      flash: {}, features: {}, unreadCount: 0,
    },
    url: '/cases', component: 'Cases/Index', version: null, scrollRegions: [], rememberedState: {},
  } as unknown as ReturnType<typeof usePage>)
}

function mount() {
  return render(<AppLayout><p>محتوى الصفحة</p></AppLayout>)
}

describe('AppLayout', () => {
  beforeEach(() => {
    window.localStorage.clear()
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, status: 200, json: () => Promise.resolve({ count: 0, groups: [] }) }))
  })
  afterEach(() => vi.unstubAllGlobals())

  it('renders the page inside the shell with a skip link', () => {
    page()
    mount()
    expect(screen.getByText('محتوى الصفحة')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'تخطَّ إلى المحتوى' })).toHaveAttribute('href', '#main-content')
    expect(document.getElementById('main-content')).toBeInTheDocument()
  })

  it('shows the section and page in the header', () => {
    page({ 'cases.viewAny': 'all' })
    mount()
    const where = screen.getByRole('navigation', { name: 'موقعك في النظام' })
    expect(within(where).getByText('إدارة القضايا')).toBeInTheDocument()
    expect(within(where).getByText('القضايا')).toHaveAttribute('aria-current', 'page')
  })

  it('offers only the create actions the user holds', () => {
    page({ 'cases.create': 'all', 'tasks.create': 'all' })
    mount()

    fireEvent.click(screen.getByRole('button', { name: 'إنشاء سجل جديد' }))
    const menu = screen.getByRole('menu', { name: 'إنشاء سجل جديد' })
    expect(within(menu).getByRole('menuitem', { name: 'قضية جديدة' })).toHaveAttribute('href', '/cases/create')
    expect(within(menu).getByRole('menuitem', { name: 'مهمة جديدة' })).toBeInTheDocument()
    expect(within(menu).queryByRole('menuitem', { name: 'إصدار فاتورة' })).not.toBeInTheDocument()
  })

  it('has no create button for a user who can create nothing', () => {
    page()
    mount()
    expect(screen.queryByRole('button', { name: 'إنشاء سجل جديد' })).not.toBeInTheDocument()
  })

  it('needs both receipt permissions before offering a receipt', () => {
    page({ 'finance.invoices.create': 'all' })
    mount()
    fireEvent.click(screen.getByRole('button', { name: 'إنشاء سجل جديد' }))
    expect(screen.queryByRole('menuitem', { name: 'تسجيل سند قبض' })).not.toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: 'إصدار فاتورة' })).toBeInTheDocument()
  })

  it('names the account by the role label the server shares', () => {
    page()
    mount()
    expect(screen.getByText('استقبال')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'حساب هند بنت محمد' }))
    const menu = screen.getByRole('menu', { name: 'حساب هند بنت محمد' })
    expect(within(menu).getByText('hind@office.sa')).toBeInTheDocument()
    expect(within(menu).getByRole('menuitem', { name: /تسجيل الخروج/ })).toBeInTheDocument()
    // «حسابي» shipped in R1: both items are live links, no longer «قريباً».
    expect(within(menu).getByRole('menuitem', { name: /حسابي/ })).toHaveAttribute('href', '/account')
    expect(within(menu).getByRole('menuitem', { name: /تغيير كلمة المرور/ })).toHaveAttribute('href', '/account#acc-pw-h')
    expect(within(menu).queryByText('قريباً')).not.toBeInTheDocument()
  })

  it('closes a header menu with Escape and returns focus to its trigger', () => {
    page({ 'cases.create': 'all' })
    mount()
    const trigger = screen.getByRole('button', { name: 'إنشاء سجل جديد' })
    fireEvent.click(trigger)
    expect(screen.getByRole('menu')).toBeInTheDocument()

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()
  })

  it('opens and closes the search with Ctrl+K', () => {
    page()
    mount()
    fireEvent.keyDown(document, { key: 'k', ctrlKey: true })
    expect(screen.getByRole('dialog', { name: 'البحث في النظام' })).toBeInTheDocument()

    fireEvent.keyDown(document, { key: 'k', ctrlKey: true })
    expect(screen.queryByRole('dialog', { name: 'البحث في النظام' })).not.toBeInTheDocument()
  })

  it('opens the search with Ctrl+K on an Arabic keyboard layout too', () => {
    page()
    mount()
    fireEvent.keyDown(document, { key: 'ن', code: 'KeyK', ctrlKey: true })
    expect(screen.getByRole('dialog', { name: 'البحث في النظام' })).toBeInTheDocument()
  })

  it('opens the search with «/» but not while the user is typing', () => {
    page()
    mount()

    const input = document.createElement('input')
    document.body.appendChild(input)
    input.focus()
    fireEvent.keyDown(input, { key: '/' })
    expect(screen.queryByRole('dialog', { name: 'البحث في النظام' })).not.toBeInTheDocument()
    input.remove()

    fireEvent.keyDown(document.body, { key: '/' })
    expect(screen.getByRole('dialog', { name: 'البحث في النظام' })).toBeInTheDocument()
  })

  it('folds the sidebar with «[» and remembers it', () => {
    page()
    mount()
    expect(screen.getByRole('button', { name: 'طيّ القائمة الجانبية' })).toBeInTheDocument()

    fireEvent.keyDown(document.body, { key: '[' })
    expect(screen.getByRole('button', { name: 'توسيع القائمة الجانبية' })).toBeInTheDocument()
    expect(window.localStorage.getItem('lcms.sidebar.collapsed')).toBe('1')
  })

  it('opens the search from the header button', () => {
    page()
    mount()
    fireEvent.click(screen.getAllByRole('button', { name: 'البحث في النظام' })[0])
    expect(screen.getByRole('dialog', { name: 'البحث في النظام' })).toBeInTheDocument()
  })
})
