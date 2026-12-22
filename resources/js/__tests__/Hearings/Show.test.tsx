import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { router } from '@inertiajs/react'
import HearingShow from '@/Pages/Hearings/Show'
import type { HearingAbilities, HearingIdentity, HearingTask, PreviousHearing, SeriesItem } from '@/types/hearings'

afterEach(() => {
  vi.mocked(router.post).mockClear()
})

const NOW = '2026-10-13 11:00'

const caseLite: NonNullable<HearingIdentity['case']> = {
  id: 'k7', number: 'C-0007', subject: 'دعوى قسمة تركة عقارية بين الورثة', type: 'commercial', client_role: 'plaintiff',
  client: 'خالد بن فهد العتيبي', open: true, filed: '2026-06-16', najiz: '4600012345', canView: true,
  parties: [
    { name: 'خالد بن فهد العتيبي', role: 'plaintiff' },
    { name: 'عبدالعزيز بن فهد العتيبي', role: 'defendant' },
    { name: 'هيئة الولاية على أموال القاصرين', role: 'third_party' },
  ],
}

const upcoming: HearingIdentity = {
  id: 'h3', date: '2026-10-14', time: '09:30', days: 1, type: 'pleading', status: 'scheduled', phase: 'upcoming', notes: null,
  court: { name: 'محكمة الأحوال الشخصية', city: 'الرياض', label: 'محكمة الأحوال الشخصية · الرياض' },
  division: 'الدائرة الثالثة', lawyer: { id: 'u1', name: 'بدر بن عبدالرحمن الغامدي' },
  reminder: { days: 1, at: '2026-10-13 08:00', sent: '2026-10-13 08:00' },
  minutes: null, case: caseLite,
}

const previous: PreviousHearing = {
  id: 'h2', date: '2026-08-27', time: '10:00', days: -47, type: 'pleading',
  minutes: { result: 'postponed', attendance: 'represented', proceedings: 'وردت إفادة هيئة الولاية.', decision: 'التأجيل لتقديم الاعتراض.', nextAction: 'الرد على اعتراض الوارث.' },
}

const series: SeriesItem[] = [
  { id: 'h1', date: '2026-07-05', time: '10:00', days: -100, type: 'preliminary', status: 'completed', phase: 'held', result: 'heard', current: false },
  { id: 'h2', date: '2026-08-27', time: '10:00', days: -47, type: 'pleading', status: 'completed', phase: 'held', result: 'postponed', current: false },
  { id: 'h3', date: '2026-10-14', time: '09:30', days: 1, type: 'pleading', status: 'scheduled', phase: 'upcoming', result: null, current: true },
]

const tasks: HearingTask[] = [
  { id: 't1', title: 'تجهيز صور صكوك العقارات', status: 'overdue', priority: 'medium', due: '2026-10-10', days: -3, assignee: 'هند القرني', can: { view: true, complete: false } },
  { id: 't2', title: 'الرد على اعتراض الوارث', status: 'new', priority: 'high', due: '2026-10-13', days: 0, assignee: 'بدر الغامدي', can: { view: true, complete: true } },
  { id: 't3', title: 'مذكرة ختامية', status: 'new', priority: 'low', due: '2026-10-30', days: 17, assignee: 'بدر الغامدي', can: { view: true, complete: true } },
]

const all: HearingAbilities = { update: true, cancel: true, addMinutes: false, editMinutes: false, createTask: true }

function show(over: Record<string, unknown> = {}) {
  const props = {
    auth: { user: null }, flash: {},
    hearing: upcoming, can: all, series, previous, next: null, now: NOW, tasks,
    documents: [{ id: 'd1', name: 'تقرير التقييم العقاري', type: 'pdf', uploader: 'بدر الغامدي', date: '2026-08-14' }],
    ...over,
  } as unknown as React.ComponentProps<typeof HearingShow>
  return render(<HearingShow {...props} />)
}

/** The record's cover — the shell's own header is also a banner, so find it by its title. */
const cover = () => screen.getByRole('heading', { level: 1 }).closest('header') as HTMLElement

describe('Hearings/Show — the hearing sheet', () => {
  it('opens an upcoming sitting as preparation — and offers no minutes yet (LIT-07)', () => {
    show()
    expect(screen.getByRole('img', { name: 'الأربعاء 14 أكتوبر 2026 الساعة 09:30' })).toBeInTheDocument()
    expect(within(cover()).getByText('قادمة')).toBeInTheDocument()
    expect(cover()).toHaveTextContent('غداً · 09:30 صباحاً')
    expect(within(cover()).getByText('موكّلنا')).toBeInTheDocument()
    expect(within(cover()).getByRole('link', { name: /تعديل الموعد/ })).toHaveAttribute('href', '/hearings/h3/edit')
    expect(screen.queryByRole('link', { name: /تسجيل المحضر/ })).not.toBeInTheDocument()

    // Preparation: the case's open tasks due by the sitting — not the one after it.
    const prep = screen.getByRole('region', { name: 'التحضير للجلسة' })
    expect(within(prep).getByText('متأخرة منذ 3 أيام')).toBeInTheDocument()
    expect(within(prep).getByText('تستحق اليوم')).toBeInTheDocument()
    expect(within(prep).queryByText('مذكرة ختامية')).not.toBeInTheDocument()
    expect(within(prep).getByRole('link', { name: /مهمة تحضير/ })).toHaveAttribute('href', '/tasks/create?case_id=k7&due_date=2026-10-13')

    expect(screen.getByRole('region', { name: 'ما انتهت إليه الجلسة السابقة' })).toHaveTextContent('الرد على اعتراض الوارث.')
    expect(screen.getByRole('link', { name: 'تنزيل «تقرير التقييم العقاري»' })).toHaveAttribute('href', '/documents/d1/download')
    expect(screen.getByRole('region', { name: 'التذكير' })).toHaveTextContent('أُرسل التذكير اليوم الساعة 08:00')
    expect(screen.getByRole('region', { name: 'المكان' })).toHaveTextContent('4600012345')
  })

  it('numbers the case’s sittings and marks this one', () => {
    show()
    const items = within(screen.getByRole('region', { name: 'جلسات هذه القضية' })).getAllByRole('listitem')
    expect(items).toHaveLength(3)
    expect(items[2]).toHaveAttribute('aria-current', 'true')
    expect(items[2]).toHaveTextContent('هذه الجلسة')
    expect(within(items[0]).getByRole('link')).toHaveAttribute('href', '/hearings/h1')
    expect(items[1]).toHaveTextContent('تأجيل')
  })

  it('cancels in a dialog rather than window.confirm, and shows the server’s refusal', () => {
    const confirm = vi.spyOn(window, 'confirm')
    vi.mocked(router.post).mockImplementation((_url, _data, options) => {
      (options as { onError?: (e: Record<string, string>) => void }).onError?.({ cancel: 'لا تُلغى جلسة سُجّل محضرها.' })
    })
    show()
    fireEvent.click(screen.getByRole('button', { name: 'إجراءات أخرى على الجلسة' }))
    fireEvent.click(screen.getByRole('menuitem', { name: /إلغاء الجلسة/ }))
    const dialog = screen.getByRole('dialog', { name: 'إلغاء جلسة الأربعاء 14 أكتوبر؟' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'إلغاء الجلسة' }))
    expect(router.post).toHaveBeenCalledWith('/hearings/h3/cancel', {}, expect.anything())
    expect(within(dialog).getByRole('alert')).toHaveTextContent('لا تُلغى جلسة سُجّل محضرها.')
    expect(confirm).not.toHaveBeenCalled()
    confirm.mockRestore()
    vi.mocked(router.post).mockReset()
  })

  it('turns a passed sitting without minutes into an urgent action', () => {
    show({
      hearing: { ...upcoming, id: 'h8', date: '2026-10-08', time: '09:00', days: -5, phase: 'missing', reminder: { days: 1, at: '2026-10-07 08:00', sent: '2026-10-07 08:00' } },
      can: { ...all, cancel: false, addMinutes: true },
    })
    expect(within(cover()).getByText('بانتظار المحضر')).toBeInTheDocument()
    expect(within(cover()).getByRole('link', { name: /تسجيل المحضر/ })).toHaveAttribute('href', '/hearings/h8/minutes')
    expect(within(cover()).getByRole('link', { name: /تعديل/ })).toHaveAttribute('href', '/hearings/h8/edit')
    expect(screen.getByRole('status')).toHaveTextContent('انعقدت هذه الجلسة قبل 5 أيام ولم يُسجَّل محضرها.')
    expect(screen.getByRole('status')).toHaveTextContent('لا توجد بعدها جلسة مجدولة')
    expect(screen.getByRole('region', { name: 'مهام مفتوحة على القضية' })).toHaveTextContent('مذكرة ختامية')
    expect(screen.queryByRole('region', { name: 'التذكير' })).not.toBeInTheDocument()
  })

  it('reads a held sitting as its official minutes, still editable', () => {
    show({
      hearing: {
        ...upcoming, id: 'h10', date: '2026-09-23', days: -20, status: 'completed', phase: 'held',
        minutes: { result: 'heard', attendance: 'represented', proceedings: 'نظرت دائرة التنفيذ في الطلب.', decision: 'إصدار أمر التنفيذ.', nextAction: 'متابعة الإفصاح.', nextDate: null, nextTime: null, recorded: '2026-09-23' },
      },
      can: { ...all, cancel: false, editMinutes: true },
      next: { id: 'h11', date: '2026-10-15', time: '10:30', days: 2, type: 'execution', phase: 'upcoming' },
    })
    expect(within(cover()).getByText('منعقدة')).toBeInTheDocument()
    expect(within(cover()).getByRole('link', { name: /تعديل المحضر/ })).toHaveAttribute('href', '/hearings/h10/minutes')
    expect(within(cover()).getByRole('button', { name: /طباعة المحضر/ })).toBeInTheDocument()
    expect(within(cover()).getByRole('link', { name: /تعديل الجلسة/ })).toHaveAttribute('href', '/hearings/h10/edit')

    const record = screen.getByRole('region', { name: 'محضر الجلسة' })
    expect(record).toHaveTextContent('تم سماع المرافعة')
    expect(record).toHaveTextContent('حضور الموكّل: ممثَّل بوكيل')
    expect(record).toHaveTextContent('إصدار أمر التنفيذ.')
    expect(screen.getByRole('region', { name: 'الجلسة التالية' })).toHaveTextContent('الخميس 15 أكتوبر · 10:30')
  })

  it('leaves a cancelled sitting read-only, without a reminder card', () => {
    show({ hearing: { ...upcoming, status: 'cancelled', phase: 'cancelled' }, can: { update: false, cancel: false, addMinutes: false, editMinutes: false, createTask: true } })
    expect(within(cover()).getByText('ملغاة')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('أُلغيت هذه الجلسة.')
    // The case number still links to its file; nothing acts on the sitting.
    expect(within(cover()).getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(['/cases/k7'])
    expect(within(cover()).queryByRole('button')).toBeNull()
    expect(screen.queryByRole('region', { name: 'التذكير' })).not.toBeInTheDocument()
  })

  it('shows nothing the viewer may not do', () => {
    show({ can: { update: false, cancel: false, addMinutes: false, editMinutes: false, createTask: false }, tasks: undefined, documents: undefined })
    expect(screen.queryByRole('link', { name: /تعديل الموعد/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'التحضير للجلسة' })).not.toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'مستندات للجلسة' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'إجراءات أخرى على الجلسة' }))
    expect(screen.queryByRole('menuitem', { name: /إلغاء الجلسة/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('menuitem', { name: /مهمة تحضير/ })).not.toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: /نسخ بيانات الجلسة/ })).toBeInTheDocument()
  })
})
