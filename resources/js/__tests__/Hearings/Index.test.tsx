import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { router, usePage } from '@inertiajs/react'
import HearingsIndex from '@/Pages/Hearings/Index'
import type { CalendarWindow, HearingFilters, HearingRow, MissedBand, ScheduleSummary } from '@/types/hearings'
import type { PaginatedData } from '@/types/models'

/* setup.ts's default page carries the lookups; keep them and swap the user. */
const defaultPage = vi.mocked(usePage).getMockImplementation()!

function asUser(permissions: Record<string, 'all' | 'own'>) {
  const page = defaultPage() as unknown as { props: Record<string, unknown> & { auth: { user: object } } }
  vi.mocked(usePage).mockReturnValue({
    ...page,
    props: { ...page.props, auth: { user: { ...page.props.auth.user, permissions, is_super: false } } },
  } as unknown as ReturnType<typeof usePage>)
}

afterEach(() => {
  vi.mocked(usePage).mockImplementation(defaultPage)
  vi.mocked(router.get).mockClear()
  vi.mocked(router.visit).mockClear()
})

const NOW = '2026-10-13 11:00'

function row(over: Partial<HearingRow> = {}): HearingRow {
  return {
    id: 'h1', date: '2026-10-14', time: '09:30', days: 1, type: 'pleading', status: 'scheduled', phase: 'upcoming', first: false,
    case: {
      id: 'k7', number: 'C-0007', subject: 'دعوى قسمة تركة عقارية بين الورثة', client_role: 'plaintiff', client: 'خالد بن فهد العتيبي',
      parties: [{ name: 'خالد بن فهد العتيبي', role: 'plaintiff' }, { name: 'عبدالعزيز بن فهد العتيبي', role: 'defendant' }],
    },
    court: 'محكمة الأحوال الشخصية · الرياض', city: 'الرياض', division: 'الدائرة الثالثة',
    lawyer: { id: 'u1', name: 'بدر الغامدي' },
    reminder: { days: 1, date: '2026-10-13', sent: true },
    result: null,
    can: { viewCase: true, update: true, cancel: true, addMinutes: false, editMinutes: false },
    ...over,
  }
}

const tomorrow = row()
const in2Days = row({
  id: 'h2', date: '2026-10-15', time: '10:30', days: 2, type: 'execution', first: true,
  case: { ...row().case!, id: 'k10', number: 'C-0010', subject: 'طلب تنفيذ حكم نهائي' },
  reminder: { days: 1, date: '2026-10-14', sent: false },
})

const summary: ScheduleSummary = {
  own: false, total: 31, upcoming: 7, horizon: 30, missed: 1,
  today: { count: 0, first: null }, tomorrow: { count: 1, first: '09:30' },
  next: { date: '2026-10-14', time: '09:30', days: 1, city: 'الرياض' },
}

const filters: HearingFilters = {
  tab: 'upcoming', view: 'list', week: null, month: null, year: null, search: null, type: null,
  lawyer_id: null, city: null, from: null, to: null, mine: null, per_page: 25,
}

const band: MissedBand = {
  total: 1,
  items: [{
    id: 'h8', date: '2026-10-08', time: '09:00', days: -5, type: 'pleading',
    case: { id: 'k8', number: 'C-0008', subject: 'الطعن في قرار إيقاف رخصة بناء', canView: true },
    lawyer: 'ماجد الحمدان', can: { addMinutes: true },
  }],
}

function page(rows: HearingRow[]): PaginatedData<HearingRow> {
  return { data: rows, current_page: 1, last_page: 1, per_page: 25, total: rows.length, from: rows.length ? 1 : null, to: rows.length || null, prev_page_url: null, next_page_url: null } as unknown as PaginatedData<HearingRow>
}

function show(over: Record<string, unknown> = {}) {
  const props = {
    auth: { user: null }, flash: {},
    filters,
    hearings: page([tomorrow, in2Days]),
    calendar: null,
    counts: { upcoming: 7, missing: 1, held: 22, cancelled: 1, all: 31 },
    missed: band,
    summary,
    access: { own: false },
    now: NOW,
    lawyers: [{ id: 'u1', name: 'بدر الغامدي' }, { id: 'u2', name: 'ماجد الحمدان' }],
    cities: ['الدمام', 'الرياض', 'جدة'],
    perPageOptions: [25, 50, 100],
    ...over,
  } as unknown as React.ComponentProps<typeof HearingsIndex>
  return render(<HearingsIndex {...props} />)
}

describe('Hearings/Index — the schedule', () => {
  it('states the whole schedule in one living sentence', () => {
    show()
    const sub = screen.getByText(/خلال 30 يوماً/).closest('p') as HTMLElement
    expect(sub).toHaveTextContent('7 جلسات قادمة خلال 30 يوماً')
    expect(sub).toHaveTextContent('غداً جلسة واحدة الساعة 09:30')
    expect(sub).toHaveTextContent('لا جلسات اليوم')
    expect(sub).toHaveTextContent('جلسة واحدة انقضت دون محضر')
  })

  it('says it about the viewer’s own sittings at scope «own», without the lawyer controls', () => {
    show({ summary: { ...summary, own: true, upcoming: 5, next: { date: '2026-10-15', time: '10:30', days: 2, city: 'الدمام' } }, access: { own: true } })
    expect(screen.getByText(/لك خلال 30 يوماً/).closest('p')).toHaveTextContent('أقربها الخميس 15 أكتوبر 10:30 في الدمام')
    expect(screen.getByText(/بانتظار محضرك/)).toBeInTheDocument()
    expect(screen.queryByRole('combobox', { name: 'المحامي' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /جلساتي/ })).not.toBeInTheDocument()
  })

  it('offers tabs with honest counts and a red count for missing minutes', () => {
    show()
    expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual(['القادمة7', 'بانتظار المحضر1', 'المنعقدة22', 'الملغاة1', 'الكل31'])
    fireEvent.click(screen.getByRole('tab', { name: /المنعقدة/ }))
    expect(router.get).toHaveBeenCalledWith('/hearings', { tab: 'held' }, expect.objectContaining({ only: expect.arrayContaining(['hearings', 'counts']) }))
  })

  it('groups the agenda by day and always shows «اليوم», even empty', () => {
    show()
    const today = screen.getByRole('region', { name: 'الثلاثاء 13 أكتوبر 2026' })
    expect(within(today).getByText('اليوم')).toBeInTheDocument()
    expect(within(today).getByText('لا جلسات اليوم.')).toBeInTheDocument()

    const tom = screen.getByRole('region', { name: 'الأربعاء 14 أكتوبر 2026' })
    expect(within(tom).getByText('غداً')).toBeInTheDocument()
    expect(within(tom).getByText('جلسة واحدة')).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'الخميس 15 أكتوبر 2026' })).getByText('بعد يومين')).toBeInTheDocument()

    // Gregorian, Western digits — never the ar-SA default.
    expect(document.body.textContent).not.toMatch(/[٠-٩]/)
  })

  it('pins the missing-minutes band above «القادمة» with a way straight to the minutes', () => {
    show()
    const region = screen.getByRole('region', { name: 'جلسات انقضت دون محضر' })
    expect(region).toHaveTextContent('جلسة انقضت دون محضر')
    expect(region).toHaveTextContent('الخميس 8 أكتوبر 09:00')
    expect(within(region).getByRole('link', { name: /تسجيل المحضر/ })).toHaveAttribute('href', '/hearings/h8/minutes')
    expect(within(region).getByRole('link', { name: 'فتح الجلسة' })).toHaveAttribute('href', '/hearings/h8')
  })

  it('ends each row with what the sitting waits for', () => {
    const held = row({ id: 'h3', date: '2026-09-23', days: -20, status: 'completed', phase: 'held', reminder: null, result: { key: 'postponed', decision: 'التأجيل للاطلاع' }, can: { ...row().can, cancel: false, editMinutes: true } })
    const missing = row({ id: 'h4', date: '2026-10-08', days: -5, phase: 'missing', reminder: null, can: { ...row().can, cancel: false, addMinutes: true } })
    const cancelled = row({ id: 'h5', date: '2026-10-01', days: -12, status: 'cancelled', phase: 'cancelled', reminder: null, can: { ...row().can, cancel: false, update: false } })
    show({ filters: { ...filters, tab: 'all' }, missed: null, hearings: page([tomorrow, in2Days, missing, held, cancelled]) })

    expect(screen.getByText('أُرسل التذكير')).toBeInTheDocument()
    expect(screen.getByText('تذكير الأربعاء 14 أكتوبر')).toBeInTheDocument()
    expect(screen.getByText('أول جلسة')).toBeInTheDocument()
    expect(screen.getByText('تأجيل')).toBeInTheDocument()
    expect(screen.getByText('التأجيل للاطلاع')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'تسجيل المحضر' })).toHaveAttribute('href', '/hearings/h4/minutes')
    expect(screen.getAllByText('ملغاة').length).toBeGreaterThan(0)
    // «اليوم» is the upcoming tab's anchor only.
    expect(screen.queryByText('لا جلسات اليوم.')).not.toBeInTheDocument()
  })

  it('cancels from the row menu in a dialog, never window.confirm', () => {
    const confirm = vi.spyOn(window, 'confirm')
    show()
    fireEvent.click(screen.getByRole('button', { name: 'إجراءات جلسة C-0007 · الأربعاء 14 أكتوبر' }))
    fireEvent.click(screen.getByRole('menuitem', { name: /إلغاء الجلسة/ }))
    const dialog = screen.getByRole('dialog', { name: 'إلغاء جلسة الأربعاء 14 أكتوبر؟' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'إلغاء الجلسة' }))
    expect(router.post).toHaveBeenCalledWith('/hearings/h1/cancel', {}, expect.anything())
    expect(confirm).not.toHaveBeenCalled()
    confirm.mockRestore()
  })

  it('shows the week on the shared strip and the chosen day’s sittings', () => {
    const calendar: CalendarWindow = { view: 'week', start: '2026-10-11', end: '2026-10-17', month: null, year: null, rows: [tomorrow, in2Days] }
    show({ filters: { ...filters, view: 'week' }, hearings: null, missed: null, calendar })

    const strip = screen.getByRole('group', { name: 'أيام الأسبوع' })
    const days = within(strip).getAllByRole('button')
    expect(days).toHaveLength(7)
    expect(within(strip).getByRole('button', { pressed: true })).toHaveTextContent('اليوم')
    expect(screen.getByText('لا جلسات في هذا اليوم.')).toBeInTheDocument()

    fireEvent.click(within(strip).getByRole('button', { name: /الأربعاء 14 أكتوبر 2026/ }))
    expect(screen.getByRole('link', { name: 'دعوى قسمة تركة عقارية بين الورثة' })).toHaveAttribute('href', '/hearings/h1')

    fireEvent.click(within(strip).getByRole('button', { name: /الجمعة 16 أكتوبر 2026/ }))
    expect(screen.getByText('عطلة نهاية الأسبوع — المحاكم لا تنعقد.')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'الأسبوع التالي' }))
    expect(router.get).toHaveBeenCalledWith('/hearings', { view: 'week', week: '2026-10-18' }, expect.anything())
  })

  it('draws the month in Gregorian, keeps cancelled sittings struck, and opens a crowded day', () => {
    const busy = ['08:30', '09:00', '10:00', '11:00', '12:00'].map((t, i) => row({ id: `b${i}`, date: '2026-10-22', time: t, days: 9 }))
    const struck = row({ id: 'c1', date: '2026-10-01', time: '10:30', status: 'cancelled', phase: 'cancelled' })
    const calendar: CalendarWindow = { view: 'month', start: '2026-09-27', end: '2026-10-31', month: 10, year: 2026, rows: [struck, ...busy] }
    show({ filters: { ...filters, view: 'month' }, hearings: null, missed: null, calendar })

    expect(screen.getByText('أكتوبر 2026')).toBeInTheDocument()
    const grid = screen.getByRole('table', { name: 'جلسات الشهر' })
    expect(within(grid).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'])

    const cancelledLink = within(grid).getAllByRole('link').find((a) => a.getAttribute('href') === '/hearings/c1') as HTMLElement
    expect(cancelledLink.className).toContain('line-through')

    // Three a day, then «+N أخرى» — a real button that opens the day.
    expect(within(grid).getAllByRole('link').filter((a) => a.getAttribute('href')?.startsWith('/hearings/b'))).toHaveLength(3)
    fireEvent.click(within(grid).getByRole('button', { name: '+2 أخرى' }))
    expect(router.get).toHaveBeenCalledWith('/hearings', { view: 'week', week: '2026-10-22' }, expect.anything())

    fireEvent.click(screen.getByRole('button', { name: 'الشهر التالي' }))
    expect(router.get).toHaveBeenCalledWith('/hearings', { view: 'month', month: 11, year: 2026 }, expect.anything())
  })

  it('offers «جدولة جلسة» only with hearings.create (UI-08)', () => {
    asUser({ 'hearings.viewAny': 'all', 'hearings.view': 'all' })
    const { unmount } = show()
    expect(screen.queryByRole('link', { name: /جدولة جلسة/ })).not.toBeInTheDocument()
    unmount()

    asUser({ 'hearings.viewAny': 'all', 'hearings.view': 'all', 'hearings.create': 'all' })
    show()
    expect(screen.getByRole('link', { name: /جدولة جلسة/ })).toHaveAttribute('href', '/hearings/create')
  })

  it('says so plainly when the office has no sittings at all', () => {
    show({ summary: { ...summary, total: 0, upcoming: 0, missed: 0, tomorrow: { count: 0, first: null } }, hearings: page([]), missed: null })
    expect(screen.getByText('لا جلسات مجدولة. الجلسة تُجدوَل من ملف قضية مفتوحة أو من هنا.')).toBeInTheDocument()
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument()
  })
})
