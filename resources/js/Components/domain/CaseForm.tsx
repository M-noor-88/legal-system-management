import { useMemo, type FormEvent, type ReactNode } from 'react'
import { Link, useForm } from '@inertiajs/react'
import { Building2, CalendarPlus, Eye, Info, Save, User, UserPlus } from 'lucide-react'
import { FieldGrid, FormSection } from '@/Components/form/FormSection'
import { Field, GroupLabel, inputClass, selectClass, textareaClass } from '@/Components/form/Field'
import { ChoiceCards } from '@/Components/form/ChoiceCards'
import { Combobox, type ComboOption } from '@/Components/form/Combobox'
import { Segmented } from '@/Components/form/Segmented'
import { FormBar, FormLayout, PreviewAside } from '@/Components/form/FormBar'
import { Card, CardHead, Code, Pill, TONE } from '@/Components/dashboard/kit'
import { PartiesLine } from '@/Components/record/PartiesLine'
import { btn } from '@/Components/ui/buttonStyles'
import { useLookup } from '@/lib/lookups'
import { clientStatus } from '@/lib/statuses'
import { countNoun } from '@/lib/format'
import { calendarInput, todayKey } from '@/lib/dates'
import { opposingRole } from '@/lib/cases'
import { cn } from '@/lib/utils'
import type { ClientOption, CourtOption, LawyerOption } from '@/types/cases'

export interface CaseFormData {
  client_id: string
  client_role: string
  opponent_name: string
  opponent_type: string
  opponent_lawyer_name: string
  opponent_phone: string
  subject: string
  type: string
  description: string
  court_id: string
  court_division: string
  filed_at: string
  najiz_case_number: string
  najiz_url: string
  lawyer_id: string
  /** Edit: '1' moves the old lawyer's upcoming sittings and open tasks with the case. */
  transfer_open_work: string
  [key: string]: string
}

/** The column is varchar(300) — the counter and `maxLength` say so before the server does (DATA-06). */
export const SUBJECT_MAX = 300

const OPPONENT = ['opponent_name', 'opponent_type', 'opponent_lawyer_name', 'opponent_phone'] as const

/** A blank case form; `?client_id=` from a client file pre-selects the client (LIT-04). */
export function emptyCase(clientId = ''): CaseFormData {
  return {
    client_id: clientId, client_role: 'plaintiff',
    opponent_name: '', opponent_type: 'company', opponent_lawyer_name: '', opponent_phone: '',
    subject: '', type: '', description: '',
    court_id: '', court_division: '', filed_at: todayKey(), najiz_case_number: '', najiz_url: '',
    lawyer_id: '', transfer_open_work: '1',
  }
}

/**
 * What goes to the server: on edit the client and the opponent are not the
 * form's to change; on create there is no previous lawyer to transfer from.
 */
export function casePayload(data: CaseFormData, mode: 'create' | 'edit', then?: 'hearing'): Record<string, unknown> {
  const drop: readonly string[] = mode === 'edit' ? ['client_id', ...OPPONENT] : ['transfer_open_work']
  const payload: Record<string, unknown> = Object.fromEntries(Object.entries(data).filter(([k]) => !drop.includes(k)))
  if (then) payload.then = then
  return payload
}

const OPEN_CASES = { one: 'قضية نشطة', two: 'قضيتان نشطتان', few: 'قضايا نشطة', many: 'قضية نشطة' }
const WEEK_HEARINGS = { one: 'جلسة واحدة', two: 'جلستان', few: 'جلسات', many: 'جلسة' }

/** «قضيتان نشطتان · جلسة واحدة هذا الأسبوع» — the load beside a lawyer's name. */
export function lawyerLoad(l: LawyerOption): string | undefined {
  if (l.activeCases === null) return undefined
  const cases = l.activeCases === 0 ? 'لا قضايا نشطة' : countNoun(l.activeCases, OPEN_CASES)
  if (l.weekHearings === null) return cases
  const week = l.weekHearings === 0 ? 'لا جلسات هذا الأسبوع' : `${countNoun(l.weekHearings, WEEK_HEARINGS)} هذا الأسبوع`
  return `${cases} · ${week}`
}

function ClientIcon({ type }: { type: string }) {
  return (
    <span aria-hidden="true" className={cn('grid size-8 place-items-center rounded-lg [&>svg]:size-4', TONE[type === 'company' ? 'gold' : 'navy'])}>
      {type === 'company' ? <Building2 /> : <User />}
    </span>
  )
}

/** «الرياض · سجل 1010778899 · قضيتان نشطتان» — what tells two similar names apart. */
function clientSub(c: ClientOption): ReactNode {
  const parts: ReactNode[] = []
  if (c.city) parts.push(c.city)
  if (c.type === 'company' && c.reg) parts.push(<>سجل <span dir="ltr">{c.reg}</span></>)
  else if (c.phone) parts.push(<span dir="ltr">{c.phone}</span>)
  if (c.activeCases) parts.push(countNoun(c.activeCases, OPEN_CASES))
  return parts.map((p, i) => <span key={i}>{i > 0 && ' · '}{p}</span>)
}

/**
 * The one case form, for opening and for editing. Editing differs in what it
 * may not touch: the client is shown, not chosen, and the parties are managed
 * from the case file — so the opponent section is not there at all.
 */
export function CaseForm({
  mode, initial, clients = [], client = null, courts, divisions, lawyers, action, cancelHref, number,
  canCreateClient = false, canScheduleHearing = false,
}: {
  mode: 'create' | 'edit'
  initial: CaseFormData
  /** Create: every client, for the picker. */
  clients?: ClientOption[]
  /** Edit: the case's client, fixed. */
  client?: ClientOption | null
  courts: CourtOption[]
  /** Divisions already used at each court, keyed by court id. */
  divisions: Record<string, string[]>
  lawyers: LawyerOption[]
  /** `/cases` (POST) or `/cases/{id}` (PUT). */
  action: string
  cancelHref: string
  /** Edit: the case number — a new case gets its number on save (DATA-07). */
  number?: string
  canCreateClient?: boolean
  canScheduleHearing?: boolean
}) {
  const form = useForm<CaseFormData>(initial)
  const { data, setData, errors, processing } = form
  const caseTypes = useLookup('case_type')
  const clientRoles = useLookup('client_role')
  const partyRoles = useLookup('party_role')
  const partyTypes = useLookup('party_type')

  const create = mode === 'create'
  const chosen = create ? clients.find((c) => c.id === data.client_id) ?? null : client
  const court = courts.find((c) => String(c.id) === data.court_id)
  const lawyer = lawyers.find((l) => l.id === data.lawyer_id)
  const suggestions = data.court_id ? divisions[data.court_id] ?? [] : []
  const opponentRole = opposingRole(data.client_role)

  const options: ComboOption[] = useMemo(() => {
    const ordered = [...clients.filter((c) => c.type === 'company'), ...clients.filter((c) => c.type !== 'company')]
    return ordered.map((c) => {
      const status = clientStatus(c.status)
      return {
        value: c.id,
        label: c.name,
        group: c.type === 'company' ? 'الشركات' : 'الأفراد',
        icon: <ClientIcon type={c.type} />,
        sub: clientSub(c),
        end: <Pill tone={status.tone}>{status.label}</Pill>,
        keywords: [c.reg, c.phone].filter(Boolean).join(' '),
      }
    })
  }, [clients])

  const cities = useMemo(() => {
    const groups = new Map<string, CourtOption[]>()
    for (const c of courts) {
      const key = c.city ?? 'أخرى'
      groups.set(key, [...(groups.get(key) ?? []), c])
    }
    return [...groups.entries()]
  }, [courts])

  function submit(e: FormEvent, then?: 'hearing') {
    e.preventDefault()
    form.transform((d) => casePayload(d, mode, then) as unknown as CaseFormData)
    if (create) form.post(action)
    else form.put(action)
  }

  return (
    <form onSubmit={(e) => submit(e)} noValidate>
      <FormLayout>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
          <FormSection
            n={1}
            id="cf-client"
            title="الموكّل وصفته في الدعوى"
            description={create ? 'ابحث بالاسم أو رقم الجوال أو السجل التجاري. يأتي محدّداً مسبقاً عند الفتح من ملف العميل.' : 'العميل ثابت في القضية؛ والأطراف تُدار من ملفها.'}
          >
            <div className="flex min-w-0 flex-col gap-[5px]">
              {chosen ? (
                <>
                  <GroupLabel id="cf-client-l" required={create}>العميل</GroupLabel>
                  <div aria-labelledby="cf-client-l" className="flex items-center gap-3 rounded-xl border border-line bg-surface-2 px-3.5 py-3">
                    <ClientIcon type={chosen.type} />
                    <div className="min-w-0 flex-1">
                      <div data-testid="picked-client" className="truncate font-bold text-ink">{chosen.name}</div>
                      <div className="truncate text-[12px] text-subtle">{clientSub(chosen)}</div>
                    </div>
                    {create && (
                      <button type="button" onClick={() => setData('client_id', '')} className={btn('ghost', 'sm')}>تغيير</button>
                    )}
                  </div>
                </>
              ) : (
                <Field id="cf-client-pick" label="العميل" required error={errors.client_id}>
                  {(a) => (
                    <Combobox
                      id={a.id}
                      describedBy={a['aria-describedby']}
                      invalid={Boolean(errors.client_id)}
                      options={options}
                      onPick={(id) => setData('client_id', id)}
                      placeholder="اكتب اسم العميل…"
                      footer={canCreateClient && (
                        <Link href="/clients/create" className="mt-1 grid grid-cols-[32px_minmax(0,1fr)] items-center gap-2.5 rounded-[9px] border-t border-line-2 px-2.5 py-2 text-[13px] font-bold text-navy-700 hover:bg-navy-50">
                          <span aria-hidden="true" className={cn('grid size-8 place-items-center rounded-lg', TONE.navy)}><UserPlus className="size-4" /></span>
                          عميل غير مسجّل؟ سجّله أولاً
                        </Link>
                      )}
                    />
                  )}
                </Field>
              )}
            </div>

            <div className="flex min-w-0 flex-col gap-[5px]">
              <GroupLabel id="cf-role-l" required>صفة الموكّل في الدعوى</GroupLabel>
              <Segmented
                labelledBy="cf-role-l"
                value={data.client_role}
                onChange={(v) => setData('client_role', v)}
                options={clientRoles.options.map((o) => ({ value: o.value, label: o.label }))}
              />
              {errors.client_role && <span className="text-[12px] font-semibold text-danger">{errors.client_role}</span>}
            </div>
          </FormSection>

          {create && (
            <FormSection
              n={2}
              id="cf-opponent"
              optional
              title="الخصم — يُضاف طرفاً في القضية"
              description="به يُقرأ سجل القضايا «فلان ضد فلان». باقي الأطراف (خبير، شاهد…) تُضاف من ملف القضية."
            >
              <FieldGrid>
                <Field id="cf-op-name" label="اسم الخصم" error={errors.opponent_name} className="min-[560px]:col-span-2">
                  {(a) => <input {...a} className={inputClass(Boolean(errors.opponent_name))} value={data.opponent_name} onChange={(e) => setData('opponent_name', e.target.value)} maxLength={150} placeholder="الاسم كما يرد في صحيفة الدعوى" />}
                </Field>
                <Field id="cf-op-role" label="صفته" hint="تُستنتج من صفة الموكّل.">
                  {(a) => <input {...a} readOnly className={cn(inputClass(), 'bg-surface-2 text-muted')} value={partyRoles.label(opponentRole)} />}
                </Field>
                <Field id="cf-op-type" label="نوعه" error={errors.opponent_type}>
                  {(a) => (
                    <select {...a} className={selectClass(Boolean(errors.opponent_type))} value={data.opponent_type} onChange={(e) => setData('opponent_type', e.target.value)}>
                      {partyTypes.options.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                    </select>
                  )}
                </Field>
                <Field id="cf-op-lawyer" label="محامي الخصم" error={errors.opponent_lawyer_name} className="min-[560px]:col-span-2">
                  {(a) => <input {...a} className={inputClass(Boolean(errors.opponent_lawyer_name))} value={data.opponent_lawyer_name} onChange={(e) => setData('opponent_lawyer_name', e.target.value)} maxLength={150} placeholder="إن كان معروفاً" />}
                </Field>
                <Field id="cf-op-phone" label="هاتف الخصم" error={errors.opponent_phone} className="min-[560px]:col-span-2">
                  {(a) => <input {...a} dir="ltr" inputMode="numeric" className={inputClass(Boolean(errors.opponent_phone), true)} value={data.opponent_phone} onChange={(e) => setData('opponent_phone', e.target.value.replace(/\D/g, '').slice(0, 10))} placeholder="05XXXXXXXX" />}
                </Field>
              </FieldGrid>
            </FormSection>
          )}

          <FormSection n={create ? 3 : 2} id="cf-subject" title="موضوع الدعوى" description="جملة واحدة تُقرأ في كل القوائم، ثم التفاصيل في الوقائع.">
            <FieldGrid>
              <Field
                id="cf-subject-in"
                label="موضوع القضية"
                required
                error={errors.subject}
                hint={<span dir="ltr" className="block text-end tabular-nums text-faint">{data.subject.length} / {SUBJECT_MAX}</span>}
                className="min-[560px]:col-span-2 min-[900px]:col-span-3"
              >
                {(a) => <input {...a} className={inputClass(Boolean(errors.subject))} value={data.subject} onChange={(e) => setData('subject', e.target.value)} maxLength={SUBJECT_MAX} placeholder="مثال: دعوى إخلاء وحدات تجارية ومطالبة بأجرة متأخرة" />}
              </Field>
              <Field id="cf-type" label="نوع القضية" required error={errors.type}>
                {(a) => (
                  <select {...a} className={selectClass(Boolean(errors.type))} value={data.type} onChange={(e) => setData('type', e.target.value)}>
                    <option value="">اختر النوع</option>
                    {caseTypes.options.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                  </select>
                )}
              </Field>
              <Field id="cf-desc" label="وقائع القضية" optional error={errors.description} className="col-span-full">
                {(a) => <textarea {...a} className={textareaClass(Boolean(errors.description))} value={data.description} onChange={(e) => setData('description', e.target.value)} placeholder="الوقائع والطلبات والمستندات الأساسية…" />}
              </Field>
            </FieldGrid>
          </FormSection>

          <FormSection n={create ? 4 : 3} id="cf-court" title="المحكمة والقيد" description="تاريخ القيد يحدّد أقدم موعد يمكن جدولة جلسة فيه.">
            <FieldGrid>
              <Field id="cf-court-in" label="المحكمة" required error={errors.court_id} className="min-[560px]:col-span-2">
                {(a) => (
                  <select {...a} className={selectClass(Boolean(errors.court_id))} value={data.court_id} onChange={(e) => setData('court_id', e.target.value)}>
                    <option value="">اختر المحكمة</option>
                    {cities.map(([city, list]) => (
                      <optgroup key={city} label={city}>
                        {list.map((c) => <option key={c.id} value={String(c.id)}>{c.city ? `${c.name} · ${c.city}` : c.name}</option>)}
                      </optgroup>
                    ))}
                  </select>
                )}
              </Field>
              <Field
                id="cf-division"
                label="الدائرة"
                error={errors.court_division}
                hint={suggestions.length > 0 ? 'تقترح الدوائر المستخدمة سابقاً في المحكمة المختارة.' : undefined}
                className="min-[560px]:col-span-2"
              >
                {(a) => (
                  <>
                    <input {...a} list="cf-division-list" className={inputClass(Boolean(errors.court_division))} value={data.court_division} onChange={(e) => setData('court_division', e.target.value)} maxLength={100} placeholder="مثال: الدائرة العقارية الثانية" />
                    <datalist id="cf-division-list">{suggestions.map((d) => <option key={d} value={d} />)}</datalist>
                  </>
                )}
              </Field>
              <Field id="cf-filed" label="تاريخ القيد" error={errors.filed_at} hint="ميلادي">
                {(a) => <input {...a} type="date" dir="ltr" className={inputClass(Boolean(errors.filed_at), true)} value={calendarInput(data.filed_at)} onChange={(e) => setData('filed_at', e.target.value)} />}
              </Field>
              <Field id="cf-najiz" label="رقم القضية في ناجز" error={errors.najiz_case_number}>
                {(a) => <input {...a} dir="ltr" inputMode="numeric" className={inputClass(Boolean(errors.najiz_case_number), true)} value={data.najiz_case_number} onChange={(e) => setData('najiz_case_number', e.target.value)} maxLength={50} placeholder="10 أرقام" />}
              </Field>
              <Field id="cf-najiz-url" label="رابط ناجز" error={errors.najiz_url} className="min-[560px]:col-span-2">
                {(a) => <input {...a} type="url" dir="ltr" className={inputClass(Boolean(errors.najiz_url), true)} value={data.najiz_url} onChange={(e) => setData('najiz_url', e.target.value)} maxLength={500} placeholder="https://" />}
              </Field>
            </FieldGrid>
          </FormSection>

          <FormSection n={create ? 5 : 4} id="cf-lawyer" title="المحامي المسؤول" description="يُبلَّغ بإسناد القضية إليه، وتظهر في «قضاياي» لديه.">
            {lawyers.length === 0 ? (
              <p className="text-[12.5px] text-subtle">لا يوجد مستخدم نشط يملك صلاحية تعديل القضايا.</p>
            ) : (
              <ChoiceCards<string>
                label="المحامي المسؤول"
                value={data.lawyer_id}
                onChange={(v) => setData('lawyer_id', v)}
                choices={lawyers.map((l) => ({
                  value: l.id,
                  title: l.name,
                  description: lawyerLoad(l),
                  icon: <span className="text-[15px] font-extrabold">{l.name.trim().charAt(0)}</span>,
                  tone: 'navy' as const,
                }))}
              />
            )}
            {errors.lawyer_id && <span role="alert" className="text-[12px] font-semibold text-danger">{errors.lawyer_id}</span>}
            {!create && data.lawyer_id !== initial.lawyer_id && (
              <label className="mt-3 flex items-start gap-2.5 rounded-[10px] border border-line bg-surface-2 px-3.5 py-3 text-[12.5px]">
                <input
                  type="checkbox"
                  checked={data.transfer_open_work === '1'}
                  onChange={(e) => setData('transfer_open_work', e.target.checked ? '1' : '0')}
                  className="mt-0.5 size-[15px] accent-navy-800"
                />
                <span>
                  <b className="font-bold">انقل العمل المفتوح إلى المحامي الجديد</b>
                  <span className="block text-subtle">الجلسات القادمة والمهام المفتوحة المسندة إلى المحامي السابق في هذه القضية. يُبلَّغ المحامي السابق بالنقل.</span>
                </span>
              </label>
            )}
          </FormSection>

          <FormBar>
            <button type="submit" disabled={processing} className={btn('primary', 'lg')}>
              <Save aria-hidden="true" />{create ? 'فتح القضية' : 'حفظ التعديلات'}
            </button>
            {create && canScheduleHearing && (
              <button type="button" disabled={processing} onClick={(e) => submit(e, 'hearing')} className={btn('ghost', 'lg')}>
                <CalendarPlus aria-hidden="true" />فتح وجدولة أول جلسة
              </button>
            )}
            <Link href={cancelHref} className={btn('text', 'md', 'ms-auto')}>إلغاء</Link>
          </FormBar>
        </div>

        <PreviewAside label="معاينة غلاف القضية">
          <Card labelledBy="cf-cover">
            <CardHead id="cf-cover" tone="gold" icon={<Eye className="size-4" />} title="غلاف القضية" />
            <div className="grid gap-2.5 p-4">
              <span className="inline-flex items-center gap-1.5 text-[12px] text-muted">
                <Code>{number ?? 'C-····'}</Code>
                {!number && 'يُخصَّص الرقم عند الحفظ'}
              </span>
              <div data-testid="cover-subject" className={cn('text-[15px] font-extrabold leading-[1.5]', data.subject.trim() ? 'text-navy-900' : 'text-placeholder')}>
                {data.subject.trim() || 'موضوع القضية'}
              </div>
              <PartiesLine
                ours={chosen?.name ?? 'الموكّل'}
                clientRole={data.client_role}
                parties={create ? [{ name: data.opponent_name.trim() || 'الخصم', role: opponentRole }] : []}
              />
              <dl className="grid gap-1.5 text-[12.5px]">
                {[
                  ['نوع القضية', data.type ? caseTypes.label(data.type) : '—'],
                  ['المحكمة', court ? (court.city ? `${court.name} · ${court.city}` : court.name) : '—'],
                  ['المحامي المسؤول', lawyer?.name ?? '—'],
                ].map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-2.5">
                    <dt className="text-muted">{k}</dt>
                    <dd className="truncate text-start font-bold text-ink">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </Card>

          <div className="flex items-start gap-2.5 rounded-[10px] border border-info-line bg-info-soft px-3.5 py-3 text-[13px] text-info">
            <Info className="mt-px size-[18px] shrink-0" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              {create
                ? 'يُضاف الموكّل طرفاً في القضية تلقائياً، والخصم إن ذُكر اسمه؛ وباقي الأطراف من ملف القضية.'
                : 'تغيير المحامي المسؤول يُبلغ المحامي الجديد بإسناد القضية إليه.'}
            </div>
          </div>
        </PreviewAside>
      </FormLayout>
    </form>
  )
}
