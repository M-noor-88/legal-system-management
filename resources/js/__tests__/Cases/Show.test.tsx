import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { router } from '@inertiajs/react'
import CaseShow from '@/Pages/Cases/Show'
import { CaseLogTab } from '@/Components/cases/CaseLogTab'
import type {
  CaseAbilities, CaseDocumentRow, CaseFees, CaseFileSummary, CaseHearing, CaseIdentity, CaseNoteRow, CasePartyRow, CaseTask, CaseTeamRow,
} from '@/types/cases'
import type { SentForm } from '../support/statefulForm'

const sent = vi.hoisted(() => ({ calls: [] as SentForm['calls'] }))

vi.mock('@inertiajs/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@inertiajs/react')>()
  const React = await import('react')
  const { statefulUseForm } = await import('../support/statefulForm')
  return {
    ...actual,
    Head: () => null,
    router: { visit: vi.fn(), get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn(), reload: vi.fn(), on: vi.fn(() => vi.fn()) },
    usePage: vi.fn(() => ({
      props: {
        auth: { user: { id: 'u1', name: 'بدر الغامدي', role: 'x', is_active: true, permissions: {} } }, flash: {},
        lookups: {
          case_type: [{ value: 'real_estate', label: 'عقارية' }, { value: 'criminal', label: 'جزائية' }],
          client_role: [{ value: 'plaintiff', label: 'مدّعٍ' }, { value: 'defendant', label: 'مدّعى عليه' }],
          party_role: [{ value: 'plaintiff', label: 'مدّعٍ' }, { value: 'defendant', label: 'مدّعى عليه' }, { value: 'witness', label: 'شاهد' }],
          party_type: [{ value: 'individual', label: 'فرد' }, { value: 'company', label: 'شركة' }],
          hearing_type: [{ value: 'preliminary', label: 'تمهيدية' }, { value: 'pleading', label: 'مرافعة' }, { value: 'judgment', label: 'نطق بالحكم' }],
          hearing_result: [{ value: 'heard', label: 'تم سماع المرافعة' }, { value: 'postponed', label: 'تأجيل' }, { value: 'judgment_issued', label: 'النطق بالحكم' }],
          client_attendance: [{ value: 'present', label: 'حاضر' }, { value: 'represented', label: 'ممثَّل بوكيل' }],
          task_priority: [{ value: 'high', label: 'عالية' }],
          contract_type: [{ value: 'fixed', label: 'مبلغ مقطوع' }],
        },
      },
      url: '/cases/k6', component: 'Cases/Show',
    })),
    useForm: statefulUseForm(React, sent),
  }
})

beforeEach(() => {
  sent.calls = []
  vi.mocked(router.delete).mockClear()
  vi.mocked(router.post).mockClear()
})

const identity: CaseIdentity = {
  id: 'k6', number: 'C-0006', subject: 'دعوى إخلاء وحدات تجارية ومطالبة بأجرة متأخرة', type: 'real_estate', client_role: 'plaintiff',
  status: 'active', outcome: null, open: true, filed: '2026-05-16', closed: null, closingNote: null,
  najizNumber: '4550067890', najizUrl: 'https://najiz.sa/case', description: 'تطالب الشركة المؤجِّرة بإخلاء ثلاث وحدات.',
  court: 'المحكمة العامة · الرياض', division: 'الدائرة العقارية الثانية', lawyer: { id: 'u1', name: 'بدر الغامدي' },
  client: { id: 'cl1', name: 'شركة رواسي الخليج', type: 'company', phone: '0112233445', authorized_person: 'فيصل الراشد', canView: true },
  otherCases: { total: 1, items: [{ id: 'k8', number: 'C-0008', subject: 'الطعن في قرار إيقاف رخصة بناء', status: 'active' }] },
  origin: null, openedBy: 'هند القرني',
}

const hearings: CaseHearing[] = [
  { id: 'h3', date: '2026-10-22', time: '10:30', days: 9, type: 'pleading', status: 'scheduled', reminder: 2,
    court: 'المحكمة العامة · الرياض', division: 'الدائرة العقارية الثانية', lawyer: 'بدر الغامدي', minutes: null, can: { view: true, addMinutes: false } },
  { id: 'h2', date: '2026-08-13', time: '10:00', days: -61, type: 'pleading', status: 'completed', reminder: 1,
    court: 'المحكمة العامة · الرياض', division: null, lawyer: 'بدر الغامدي',
    minutes: { result: 'postponed', attendance: 'represented', proceedings: 'حضرت المدعى عليها وطلبت مهلة للصلح.', decision: 'تأجيل الجلسة لإتاحة فرصة الصلح.', nextAction: 'متابعة مقترح الصلح مع وكيل المستأجر' },
    can: { view: true, addMinutes: false } },
]

const tasks: CaseTask[] = [
  { id: 't1', title: 'متابعة مقترح الصلح', status: 'in_progress', priority: 'high', due: '2026-10-20', days: 7, reminder: 2, assignee: 'بدر الغامدي', can: { view: true, complete: true } },
  { id: 't2', title: 'إعداد كشف حساب الأجرة', status: 'completed', priority: 'high', due: '2026-06-20', days: -115, reminder: 0, assignee: 'هند القرني', can: { view: true, complete: false } },
]

const parties: CasePartyRow[] = [
  { id: 'p1', name: 'شركة رواسي الخليج', role: 'plaintiff', type: 'company', phone: '0112233445', lawyer_name: 'بدر الغامدي', notes: 'الموكّل', isClient: true },
  { id: 'p2', name: 'مؤسسة الواجهة الذهبية', role: 'defendant', type: 'company', phone: '0117766554', lawyer_name: null, notes: 'المستأجر.', isClient: false },
]

const notes: CaseNoteRow[] = [
  { id: 'n1', content: 'المستأجر متأخر عن سداد أربعة أقساط.', author: { id: 'u1', name: 'بدر الغامدي' }, at: '2026-06-25T09:00:00+03:00', date: '2026-06-25', can: { delete: true } },
  { id: 'n2', content: 'ملاحظة زميل.', author: { id: 'u2', name: 'ماجد الحمدان' }, at: '2026-06-20T09:00:00+03:00', date: '2026-06-20', can: { delete: false } },
]

const team: CaseTeamRow[] = [{ id: 'm1', user: { id: 'u2', name: 'ماجد الحمدان' }, role: 'محامٍ مساعد', since: '2026-05-21' }]

const documents: CaseDocumentRow[] = [
  { id: 'd1', name: 'عقد الإيجار الموحّد', type: 'pdf', size: 1000, shared: false, clientUpload: false, uploader: 'بدر الغامدي', date: '2026-05-16', can: { delete: true } },
  { id: 'd2', name: 'الإنذار الموجّه للمستأجر', type: 'pdf', size: 1000, shared: false, clientUpload: false, uploader: 'بدر الغامدي', date: '2026-05-15', can: { delete: true } },
]

const fees: CaseFees = {
  contracts: [{ id: 'f1', number: 'FC-006', type: 'fixed', total: 85000, installments: 2, collected: 42500, remaining: 42500, status: 'active' }],
  overdue: [{ id: 'i1', number: 'INV-2026-10', due: '2026-09-17', days: -26, remaining: 42500 }],
}

const summary: CaseFileSummary = {
  now: '2026-10-13 11:00',
  access: { hearings: true, tasks: true, documents: true, finance: true },
  counts: { hearings: 2, tasks: { open: 1, done: 1 }, parties: 2, documents: 2, notes: 2, team: 1 },
}

const all: CaseAbilities = {
  update: true, close: true, addParty: true, addNote: true, manageTeam: true, uploadDocument: true,
  toggleShare: true, addHearing: true, addTask: true, registerReceipt: true, viewCasesList: true,
}
/** The record's cover — the app header is a banner too. */
const masthead = () => screen.getByRole('heading', { level: 1 }).closest('header') as HTMLElement

const none = Object.fromEntries(Object.keys(all).map((k) => [k, false])) as unknown as CaseAbilities

function show(over: Partial<Record<string, unknown>> = {}) {
  const props = {
    auth: { user: null }, flash: {},
    case: identity, summary, can: all, parties, notes, team, hearings, tasks, documents, fees,
    teamCandidates: [{ id: 'u3', name: 'سارة القحطاني' }],
    ...over,
  } as unknown as React.ComponentProps<typeof CaseShow>
  return render(<CaseShow {...props} />)
}

describe('Cases/Show — the case file', () => {
  it('covers the case: number, Najiz, the parties in court order, court, lawyer, filing date', () => {
    show()
    expect(screen.getByRole('heading', { level: 1, name: identity.subject })).toBeInTheDocument()
    expect(screen.getByText('ملف قضية · عقارية')).toBeInTheDocument()
    expect(screen.getByText('4550067890')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'نسخ رقم القضية' })).toBeInTheDocument()

    const cover = masthead()
    const text = cover.textContent ?? ''
    // Our client's own party row is the «موكّلنا» chip — never listed twice.
    expect(within(cover).getAllByText('شركة رواسي الخليج')).toHaveLength(1)
    expect(text.indexOf('شركة رواسي الخليج')).toBeLessThan(text.indexOf('مؤسسة الواجهة الذهبية'))
    expect(within(cover).getByText('موكّلنا')).toBeInTheDocument()
    expect(within(cover).getByText('المحكمة العامة · الرياض — الدائرة العقارية الثانية')).toBeInTheDocument()
    expect(within(cover).getByText('المحامي المسؤول: بدر الغامدي')).toBeInTheDocument()
    expect(within(cover).getByText('تاريخ القيد 16 مايو 2026')).toBeInTheDocument()

    expect(screen.getByRole('link', { name: /جدولة جلسة/ })).toHaveAttribute('href', '/hearings/create?case_id=k6')
    expect(screen.getByRole('link', { name: /^مهمة$/ })).toHaveAttribute('href', '/tasks/create?case_id=k6')
    expect(screen.getByRole('link', { name: /تعديل/ })).toHaveAttribute('href', '/cases/k6/edit')
  })

  it('answers where the case stands in three cells', () => {
    show()
    const strip = screen.getByRole('region', { name: 'موقف القضية الآن' })
    expect(strip).toHaveTextContent('الخميس 22 أكتوبر · 10:30 صباحاً')
    expect(strip).toHaveTextContent('مرافعة · بعد 9 أيام · التذكير قبل يومين')
    expect(strip).toHaveTextContent('آخر جلسة — الخميس 13 أغسطس')
    expect(strip).toHaveTextContent('تأجيل الجلسة لإتاحة فرصة الصلح.')
    expect(strip).toHaveTextContent('متابعة مقترح الصلح مع وكيل المستأجر')
    expect(strip).toHaveTextContent('مهمة قيد التنفيذ لدى بدر الغامدي · تستحق الثلاثاء 20 أكتوبر')
  })

  it('tells the case sitting by sitting, and folds in every event on demand', () => {
    show()
    const timeline = screen.getByRole('list', { name: 'مسار القضية' })
    expect(within(timeline).getAllByRole('listitem')).toHaveLength(3)
    expect(timeline).toHaveTextContent('قادمة · بعد 9 أيام')
    expect(timeline).toHaveTextContent('قرار المحكمة')
    expect(timeline).toHaveTextContent('ممثَّل بوكيل')
    expect(timeline).toHaveTextContent('فُتح الملف في النظام بواسطة هند القرني')

    fireEvent.click(screen.getByRole('radio', { name: 'كل الأحداث' }))
    const items = within(screen.getByRole('list', { name: 'مسار القضية' })).getAllByRole('listitem').map((li) => li.textContent ?? '')
    expect(items).toHaveLength(8)
    expect(items[1]).toContain('مهمة تستحق: متابعة مقترح الصلح')
    expect(items.some((t) => t.includes('أُنجزت: إعداد كشف حساب الأجرة'))).toBe(true)
    expect(items.some((t) => t.includes('ملاحظة من بدر الغامدي'))).toBe(true)
    // Two documents on consecutive days read as one event.
    expect(items.some((t) => t.includes('15–16 مايو') && t.includes('رُفع مستندان'))).toBe(true)
    expect(items.at(-1)).toContain('قيد الدعوى')
  })

  it('sets the client, the opponent, the fees and the team beside the timeline', () => {
    show()
    expect(screen.getByRole('link', { name: 'شركة رواسي الخليج' })).toHaveAttribute('href', '/clients/cl1')
    expect(screen.getByText(/قضية أخرى للعميل/)).toBeInTheDocument()
    expect(screen.getByText(/بلا محامٍ مسجّل/)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'الأتعاب' })).toBeInTheDocument()
    expect(screen.getByText(/متأخرة منذ 26 يوماً/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'تسجيل سند' })).toHaveAttribute('href', '/finance/invoices/i1?receipt=1')
    expect(screen.getByText('محامٍ مساعد · منذ 21 مايو 2026')).toBeInTheDocument()
    expect(document.body.textContent).not.toMatch(/[٠-٩]/)
  })

  it('counts each tab from the immediate payload, and drops a tab its viewer may not open', () => {
    const { unmount } = show()
    expect(screen.getByRole('tab', { name: /الجلسات/ })).toHaveTextContent('2')
    expect(screen.getByRole('tab', { name: /المهام/ })).toHaveTextContent('2')
    expect(screen.getByRole('tab', { name: /الفريق/ })).toHaveTextContent('2')
    unmount()

    show({
      hearings: undefined, tasks: undefined, documents: undefined, fees: undefined,
      summary: { ...summary, counts: { ...summary.counts, hearings: null, tasks: null, documents: null } },
    })
    expect(screen.queryByRole('tab', { name: /الجلسات/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('tab', { name: /المستندات/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'الأتعاب' })).not.toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'موقف القضية الآن' })).not.toBeInTheDocument()
  })

  it('shows nothing the viewer may not do', () => {
    show({ can: none })
    expect(screen.queryByRole('link', { name: /جدولة جلسة/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /تعديل/ })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'إجراءات أخرى على القضية' }))
    const items = screen.getAllByRole('menuitem').map((m) => m.textContent)
    expect(items).toEqual(['فتح في ناجز', 'طباعة ملخص القضية'])

    fireEvent.click(screen.getByRole('tab', { name: /الأطراف/ }))
    expect(screen.queryByRole('button', { name: /تعديل الطرف/ })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('tab', { name: /الملاحظات/ }))
    expect(screen.queryByLabelText('ملاحظة جديدة')).not.toBeInTheDocument()
  })

  it('reads a closed case from its band and leaves printing as the one action', () => {
    const judged: CaseHearing = { ...hearings[1], id: 'h9', date: '2026-08-09', minutes: { ...hearings[1].minutes!, result: 'judgment_issued', decision: 'عدم إدانة المدعى عليه.' } }
    show({
      case: { ...identity, status: 'closed', open: false, outcome: 'won', closed: '2026-08-14', closingNote: 'صدر الحكم لصالح الموكّل.' },
      hearings: [judged, hearings[1]],
      can: { ...none, addNote: true },
    })

    const cover = masthead()
    expect(within(cover).getByText('مغلقة')).toBeInTheDocument()
    expect(within(cover).getByText('فوز')).toBeInTheDocument()
    expect(cover).toHaveTextContent('أُغلقت في 14 أغسطس 2026 بالنتيجة: فوز')
    expect(cover).toHaveTextContent('الحكم في جلسة الأحد 9 أغسطس: عدم إدانة المدعى عليه.')
    expect(cover).toHaveTextContent('ملاحظة الإغلاق: صدر الحكم لصالح الموكّل.')
    expect(within(cover).getByRole('button', { name: /طباعة الملخص/ })).toBeInTheDocument()
    expect(within(cover).queryByRole('button', { name: 'إجراءات أخرى على القضية' })).not.toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'موقف القضية الآن' })).not.toBeInTheDocument()
  })
})

describe('Cases/Show — the tabs', () => {
  it('edits any party, deletes any but our client, and asks first (LIT-08)', async () => {
    show()
    fireEvent.click(screen.getByRole('tab', { name: /الأطراف/ }))

    expect(screen.getByRole('button', { name: 'تعديل الطرف شركة رواسي الخليج' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'حذف الطرف شركة رواسي الخليج' })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'حذف الطرف مؤسسة الواجهة الذهبية' }))
    expect(router.delete).not.toHaveBeenCalled()
    fireEvent.click(await screen.findByRole('button', { name: 'حذف الطرف' }))
    await waitFor(() => expect(router.delete).toHaveBeenCalledWith('/cases/k6/parties/p2', expect.anything()))
  })

  it('corrects a party in its dialog, note field included (LIT-14)', () => {
    show()
    fireEvent.click(screen.getByRole('tab', { name: /الأطراف/ }))
    fireEvent.click(screen.getByRole('button', { name: 'تعديل الطرف مؤسسة الواجهة الذهبية' }))

    const dialog = screen.getByRole('dialog', { name: 'تعديل الطرف «مؤسسة الواجهة الذهبية»' })
    expect(within(dialog).getByLabelText(/الاسم/)).toHaveValue('مؤسسة الواجهة الذهبية')
    fireEvent.change(within(dialog).getByLabelText(/ملاحظة/), { target: { value: 'المستأجر الأصلي' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'حفظ التعديل' }))

    expect(sent.calls[0]).toMatchObject({ method: 'put', url: '/cases/k6/parties/p2', payload: { name: 'مؤسسة الواجهة الذهبية', notes: 'المستأجر الأصلي' } })
  })

  it('lets an author delete their own note only (SEC-19)', () => {
    show()
    fireEvent.click(screen.getByRole('tab', { name: /الملاحظات/ }))
    expect(screen.getAllByRole('button', { name: 'حذف الملاحظة' })).toHaveLength(1)
    expect(screen.getByText('داخلية · لا تظهر في البوابة')).toBeInTheDocument()
  })

  it('completes a task in place, after a confirmation', async () => {
    show()
    fireEvent.click(screen.getByRole('tab', { name: /المهام/ }))
    expect(screen.getByRole('radio', { name: 'المفتوحة 1' })).toHaveAttribute('aria-checked', 'true')

    fireEvent.click(screen.getByRole('button', { name: 'إنجاز المهمة «متابعة مقترح الصلح»' }))
    fireEvent.click(await screen.findByRole('button', { name: 'إنجاز المهمة' }))
    await waitFor(() => expect(router.post).toHaveBeenCalledWith('/tasks/t1/complete', {}, expect.anything()))
  })

  it('keeps the responsible lawyer as a fixed team row and explains what a team is not', () => {
    show()
    fireEvent.click(screen.getByRole('tab', { name: /الفريق/ }))
    expect(screen.getByText('الفريق للتنسيق الداخلي — لا يغيّر من يرى القضية')).toBeInTheDocument()
    expect(screen.getByText('مسؤول')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'إزالة ماجد الحمدان من الفريق' })).toBeInTheDocument()
  })

  it('closes a case with an outcome, warning how many upcoming sittings closing cancels', () => {
    show({ upcomingHearings: 3 })
    fireEvent.click(screen.getByRole('button', { name: 'إجراءات أخرى على القضية' }))
    fireEvent.click(screen.getByRole('menuitem', { name: /إغلاق القضية/ }))

    const dialog = screen.getByRole('dialog', { name: /إغلاق القضية/ })
    expect(dialog).toHaveTextContent('ستُلغى 3 جلسات قادمة تلقائياً بالإغلاق (أقربها الخميس 22 أكتوبر)، ولن تُرسل عنها تذكيرات.')
    const submit = within(dialog).getByRole('button', { name: 'إغلاق القضية' })
    expect(submit).toBeDisabled()

    fireEvent.click(within(dialog).getByRole('radio', { name: 'فوز' }))
    fireEvent.click(submit)
    expect(sent.calls.at(-1)).toMatchObject({ method: 'post', url: '/cases/k6/close', payload: { outcome: 'won' } })
  })

  it('says nothing about cancellations when no sitting is ahead', () => {
    show({ upcomingHearings: 0, hearings: [] })
    fireEvent.click(screen.getByRole('button', { name: 'إجراءات أخرى على القضية' }))
    fireEvent.click(screen.getByRole('menuitem', { name: /إغلاق القضية/ }))

    expect(screen.getByRole('dialog', { name: /إغلاق القضية/ })).not.toHaveTextContent('ستُلغى')
  })
})

describe('Cases — the log tab', () => {
  it('reads events in Arabic, edits with the labels of the fields they changed', () => {
    render(<CaseLogTab entries={[
      { id: '3', event: 'closed', causer: 'بدر الغامدي', at: '2026-08-14T09:00:00+03:00', outcome: 'won', fields: [] },
      { id: '2', event: 'updated', causer: 'هند القرني', at: '2026-06-01T10:00:00+03:00', outcome: null, fields: ['الموضوع', 'تاريخ القيد'] },
      { id: '1', event: 'created', causer: null, at: '2026-05-16T11:00:00+03:00', outcome: null, fields: [] },
    ]} />)

    expect(screen.getByText('إغلاق القضية')).toBeInTheDocument()
    expect(screen.getByText(/النتيجة: فوز/)).toBeInTheDocument()
    expect(screen.getByText('الحقول: الموضوع، تاريخ القيد')).toBeInTheDocument()
    expect(screen.getByText('فتح القضية')).toBeInTheDocument()
    expect(screen.getByText(/^النظام · \d+ مايو 2026 · \d\d:\d\d$/)).toBeInTheDocument()
  })

  it('says what it will hold when empty', () => {
    render(<CaseLogTab entries={[]} />)
    expect(screen.getByText('لا أحداث مسجّلة بعد')).toBeInTheDocument()
  })
})
