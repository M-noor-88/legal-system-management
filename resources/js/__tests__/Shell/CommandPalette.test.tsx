import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { router, usePage } from '@inertiajs/react'
import { CommandPalette, fold } from '@/Components/shell/CommandPalette'

/**
 * Ctrl+K: pages and actions matched locally from navigation + permissions,
 * records from GET /search (debounced, scoped server-side), keyboard-first.
 */

function page(opts: { permissions?: Record<string, 'all' | 'own'>; isSuper?: boolean } = {}) {
  vi.mocked(usePage).mockReturnValue({
    props: {
      auth: { user: { id: 'u1', name: 'سلطان', email: 'a@b.sa', role: 'x', is_active: true, is_super: opts.isSuper ?? false, permissions: opts.permissions ?? {} } },
      flash: {}, features: {}, unreadCount: 0,
    },
    url: '/dashboard', component: 'Test', version: null, scrollRegions: [], rememberedState: {},
  } as unknown as ReturnType<typeof usePage>)
}

const caseHit = {
  key: 'cases', label: 'القضايا',
  items: [{ id: 'c1', code: 'C-0008', title: 'الطعن في قرار إيقاف رخصة بناء', subtitle: 'شركة رواسي · إدارية', status: { label: 'نشطة', tone: 'info' }, href: '/cases/c1' }],
}

let fetchMock: ReturnType<typeof vi.fn>

function respond(body: unknown, status = 200) {
  fetchMock = vi.fn().mockResolvedValue({ ok: status < 400, status, json: () => Promise.resolve(body) })
  vi.stubGlobal('fetch', fetchMock)
}

function mount(onClose = vi.fn()) {
  render(<CommandPalette open onClose={onClose} />)
  return { onClose, input: screen.getByRole('combobox', { name: 'نص البحث' }) }
}

function type(input: HTMLElement, value: string) {
  fireEvent.change(input, { target: { value } })
}

describe('CommandPalette', () => {
  beforeEach(() => {
    window.localStorage.clear()
    vi.mocked(router.visit).mockClear()
    respond({ query: '', groups: [] })
  })
  afterEach(() => vi.unstubAllGlobals())

  it('folds Arabic spelling variants the same way the server does', () => {
    expect(fold('مؤسسة البيان')).toBe(fold('مؤسسه البيان'))
    expect(fold('مُؤَسَّسَة')).toBe(fold('مؤسسة'))
    expect(fold('إدارية')).toBe(fold('ادارية'))
    expect(fold('C-0008')).toBe('c-0008')
  })

  it('opens on quick actions and pages, with the input focused', async () => {
    page({ isSuper: true })
    const { input } = mount()
    await waitFor(() => expect(input).toHaveFocus())
    expect(screen.getByText('إجراءات سريعة')).toBeInTheDocument()
    expect(screen.getByText('انتقال إلى صفحة')).toBeInTheDocument()
    expect(screen.getByRole('option', { name: /قضية جديدة/ })).toBeInTheDocument()
  })

  it('offers only the scopes the user may search', () => {
    page({ permissions: { 'cases.viewAny': 'own' } })
    mount()
    const scopes = screen.getByRole('group', { name: 'نطاق البحث' })
    expect(within(scopes).getByRole('button', { name: 'القضايا' })).toBeInTheDocument()
    expect(within(scopes).queryByRole('button', { name: 'الفواتير' })).not.toBeInTheDocument()
    expect(within(scopes).queryByRole('button', { name: 'العملاء' })).not.toBeInTheDocument()
  })

  it('matches pages locally and opens the highlighted one with Enter', () => {
    page({ isSuper: true })
    const { input, onClose } = mount()
    type(input, 'المستند')

    // Looked up by text: the match is wrapped in <mark>, and jsdom (which has
    // no layout) pads the accessible name around it — browsers do not.
    const option = screen.getAllByRole('option').find((o) => o.textContent?.includes('المستندات'))
    expect(option).toBeDefined()
    expect(option?.querySelector('mark')).toHaveTextContent('المستند')
    if (!option) return
    expect(option).toHaveAttribute('aria-selected', 'true')
    expect(input).toHaveAttribute('aria-activedescendant', option.id)

    fireEvent.keyDown(input, { key: 'Enter' })
    expect(onClose).toHaveBeenCalled()
    expect(router.visit).toHaveBeenCalledWith('/documents')
  })

  it('matches a page by its keywords', () => {
    page({ isSuper: true })
    const { input } = mount()
    type(input, 'زاتكا')
    expect(screen.getByRole('option', { name: /الفواتير/ })).toBeInTheDocument()
  })

  it('never offers a page the user may not open', () => {
    page({ permissions: { 'cases.viewAny': 'all' } })
    const { input } = mount()
    type(input, 'الفواتير')
    expect(screen.queryByRole('option', { name: /الفواتير/ })).not.toBeInTheDocument()
  })

  it('fetches records, shows them ranked first for a typed number, and remembers the pick', async () => {
    page({ isSuper: true })
    respond({ query: 'C-0008', groups: [caseHit] })
    const { input } = mount()
    type(input, 'C-0008')

    const option = await screen.findByRole('option', { name: /الطعن في قرار إيقاف رخصة بناء/ })
    expect(fetchMock).toHaveBeenCalledWith('/search?q=C-0008', expect.objectContaining({ credentials: 'same-origin' }))
    expect(option).toHaveAttribute('aria-selected', 'true')
    expect(within(option).getByText('نشطة')).toBeInTheDocument()

    fireEvent.keyDown(input, { key: 'Enter' })
    expect(router.visit).toHaveBeenCalledWith('/cases/c1')
    expect(window.localStorage.getItem('lcms.search.recent.u1')).toContain('/cases/c1')
  })

  it('shows recently opened records first next time', () => {
    page({ isSuper: true })
    window.localStorage.setItem('lcms.search.recent.u1', JSON.stringify([{ group: 'cases', record: caseHit.items[0] }]))
    mount()
    expect(screen.getByText('فُتحت مؤخراً')).toBeInTheDocument()
    expect(screen.getByRole('option', { name: /الطعن في قرار إيقاف رخصة بناء/ })).toBeInTheDocument()
  })

  it('does not ask the server for one character', async () => {
    page({ isSuper: true })
    const { input } = mount()
    type(input, 'C')
    await new Promise((r) => setTimeout(r, 300))
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('reports a failed search and retries on request', async () => {
    page({ isSuper: true })
    respond({}, 500)
    const { input } = mount()
    type(input, 'قضية مفقودة')

    expect(await screen.findByText('تعذّر البحث الآن.')).toBeInTheDocument()

    respond({ query: 'x', groups: [caseHit] })
    fireEvent.click(screen.getByRole('button', { name: 'إعادة المحاولة' }))
    expect(await screen.findByRole('option', { name: /الطعن في قرار/ })).toBeInTheDocument()
  })

  it('says the session ended when the server answers 401', async () => {
    page({ isSuper: true })
    respond({}, 401)
    const { input } = mount()
    type(input, 'رواسي')
    expect(await screen.findByText(/انتهت الجلسة/)).toBeInTheDocument()
  })

  it('moves with the arrows, cycles scope with Tab, and closes with Escape', () => {
    page({ isSuper: true })
    const { input, onClose } = mount()

    const options = screen.getAllByRole('option')
    expect(options[0]).toHaveAttribute('aria-selected', 'true')
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    expect(screen.getAllByRole('option')[1]).toHaveAttribute('aria-selected', 'true')
    fireEvent.keyDown(input, { key: 'ArrowUp' })
    fireEvent.keyDown(input, { key: 'ArrowUp' })
    expect(screen.getAllByRole('option').at(-1)).toHaveAttribute('aria-selected', 'true')

    fireEvent.keyDown(input, { key: 'Tab' })
    expect(screen.getByRole('button', { name: 'القضايا' })).toHaveAttribute('aria-pressed', 'true')
    fireEvent.keyDown(input, { key: 'Tab', shiftKey: true })
    expect(screen.getByRole('button', { name: 'الكل' })).toHaveAttribute('aria-pressed', 'true')

    fireEvent.keyDown(input, { key: 'Escape' })
    expect(onClose).toHaveBeenCalled()
  })

  it('says when nothing matches', async () => {
    page({ isSuper: true })
    const { input } = mount()
    type(input, 'لاشيءمطابق')
    expect(await screen.findByText('لا نتائج لـ «لاشيءمطابق»')).toBeInTheDocument()
  })
})
