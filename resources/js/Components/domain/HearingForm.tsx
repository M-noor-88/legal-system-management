import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, router, useForm } from '@inertiajs/react'
import { CalendarDays, Eye, Info, Save, Scale, TriangleAlert } from 'lucide-react'
import { FieldGrid, FormSection } from '@/Components/form/FormSection'
import { Field, GroupLabel, inputClass, selectClass, textareaClass } from '@/Components/form/Field'
import { Combobox, type ComboOption } from '@/Components/form/Combobox'
import { Segmented } from '@/Components/form/Segmented'
import { FormBar, FormLayout, PreviewAside } from '@/Components/form/FormBar'
import { Card, CardHead, Code, Pill, TONE } from '@/Components/dashboard/kit'
import { PartiesLine } from '@/Components/record/PartiesLine'
import { HearingLeaf } from '@/Components/hearings/HearingLeaf'
import { btn, TEXT_LINK } from '@/Components/ui/buttonStyles'
import { useLookup } from '@/lib/lookups'
import { HEARING_PHASE } from '@/lib/statuses'
import { AR_DAYS, formatDay, formatDayLong, formatWeekdayDay, isWeekend, parseYmd, relativeDays } from '@/lib/format'
import { REMINDER_HOUR, REMINDER_OPTIONS, reminderDay, reminderShort } from '@/lib/reminders'
import { gapText, joinDateTime, minutesOf } from '@/lib/hearings'
import { cn } from '@/lib/utils'
import type { CourtOption } from '@/types/cases'
import type { DayLoadItem, HearingCaseOption } from '@/types/hearings'

export interface HearingFormData {
  case_id: string
  lawyer_id: string
  court_id: string
  court_division: string
  type: string
  /** `YYYY-MM-DD` and `HH:mm` — composed into `scheduled_at` on submit. */
  date: string
  time: string
  reminder_days: number
  notes: string
  [key: string]: string | number
}

/** A blank form; `?case_id=` from a case file fills the case and what it carries. */
export function emptyHearing(c?: HearingCaseOption | null, lawyerIds: string[] = []): HearingFormData {
  return {
    case_id: c?.id ?? '',
    lawyer_id: c?.lawyer_id && lawyerIds.includes(c.lawyer_id) ? c.lawyer_id : '',
    court_id: c?.court_id ? String(c.court_id) : '',
    court_division: c?.division ?? '',
    type: '',
    date: '',
    time: '10:00',
    reminder_days: 1,
    notes: '',
  }
}

/** What goes to the server: one `scheduled_at` instant, and — on edit — no case. */
export function hearingPayload(data: HearingFormData, mode: 'create' | 'edit'): Record<string, unknown> {
  const { date, time, case_id, ...rest } = data
  return {
    ...rest,
    ...(mode === 'create' ? { case_id } : {}),
    scheduled_at: joinDateTime(date, time),
  }
}

/** The first name and the last — «ماجد الحمدان» — for the day-load heading. */
function shortName(name: string): string {
  const words = name.trim().split(/\s+/).filter((w) => w !== 'بن' && w !== 'بنت')
  return words.length > 2 ? `${words[0]} ${words[words.length - 1]}` : name
}

/**
 * The one hearing form, for scheduling and for editing. Editing differs in what
 * it may not touch: the case is shown, not chosen — and a sitting already held
 * keeps its date without the «not before today» floor (the server's rule).
 */
export function HearingForm({
  mode, initial, cases = [], fixedCase = null, courts, lawyers, dayLoad, action, cancelHref, heldOrPast = false,
}: {
  mode: 'create' | 'edit'
  initial: HearingFormData
  /** Create: the open cases within the viewer's reach. */
  cases?: HearingCaseOption[]
  /** Edit: the hearing's case, fixed. */
  fixedCase?: HearingCaseOption | null
  courts: CourtOption[]
  lawyers: { id: string; name: string }[]
  /** The chosen lawyer's other sittings that day — fetched on demand. */
  dayLoad?: DayLoadItem[] | null
  /** `/hearings` (POST) or `/hearings/{id}` (PUT). */
  action: string
  cancelHref: string
  /** Edit of a sitting whose date has passed: no «not before today» floor. */
  heldOrPast?: boolean
}) {
  const form = useForm<HearingFormData>(initial)
  const { data, setData, errors, processing } = form
  const hearingTypes = useLookup('hearing_type')
  const create = mode === 'create'
  const today = useMemo(() => {
    const d = new Date()
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  }, [])

  const chosen = create ? cases.find((c) => c.id === data.case_id) ?? null : fixedCase
  const court = courts.find((c) => String(c.id) === data.court_id)
  const lawyer = lawyers.find((l) => l.id === data.lawyer_id)
  const floor = [heldOrPast ? '' : today, chosen?.filed ?? ''].filter(Boolean).sort().pop() ?? ''

  /* ── The lawyer's day: a partial reload of `dayLoad` as the date or the lawyer changes ── */
  const [loadingDay, setLoadingDay] = useState(false)
  const asked = useRef('')
  useEffect(() => {
    if (!data.date || !data.lawyer_id || !parseYmd(data.date)) return
    const key = `${data.date}|${data.lawyer_id}`
    if (asked.current === key) return
    const timer = window.setTimeout(() => {
      asked.current = key
      router.reload({
        only: ['dayLoad'],
        data: { date: data.date, lawyer_id: data.lawyer_id },
        replace: true,
        onStart: () => setLoadingDay(true),
        onFinish: () => setLoadingDay(false),
      })
    }, 250)
    return () => window.clearTimeout(timer)
  }, [data.date, data.lawyer_id])

  const options: ComboOption[] = useMemo(() => cases.map((c) => ({
    value: c.id,
    label: c.subject,
    icon: <span aria-hidden="true" className={cn('grid size-8 place-items-center rounded-lg [&>svg]:size-4', TONE.navy)}><Scale /></span>,
    sub: <><span dir="ltr" className="font-mono">{c.number}</span>{c.client && ` · ${c.client}`}</>,
    end: c.missed ? <Pill tone="danger">بانتظار المحضر</Pill> : undefined,
    keywords: [c.number, c.client].filter(Boolean).join(' '),
  })), [cases])

  /** Picking a case fills the court, the division and the lawyer — all still changeable (LIT-18). */
  function pickCase(id: string) {
    const c = cases.find((x) => x.id === id)
    if (!c) return
    setData({
      ...data,
      case_id: c.id,
      court_id: c.court_id ? String(c.court_id) : data.court_id,
      court_division: c.division ?? data.court_division,
      lawyer_id: c.lawyer_id && lawyers.some((l) => l.id === c.lawyer_id) ? c.lawyer_id : data.lawyer_id,
    })
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    form.transform((d) => hearingPayload(d, mode) as unknown as HearingFormData)
    if (create) form.post(action)
    else form.put(action)
  }

  const cities = useMemo(() => {
    const groups = new Map<string, CourtOption[]>()
    for (const c of courts) groups.set(c.city ?? 'أخرى', [...(groups.get(c.city ?? 'أخرى') ?? []), c])
    return [...groups.entries()]
  }, [courts])

  // The unified lead times (LIT-17) — plus a sitting's own older value, so an
  // edit never silently changes a lead time nobody touched.
  const leadTimes: number[] = REMINDER_OPTIONS.map((o) => o.value)
  if (!leadTimes.includes(data.reminder_days)) leadTimes.push(data.reminder_days)
  const reminderOptions = leadTimes.map((d) => ({ value: String(d), label: reminderShort(d) }))
  const remindOn = data.date ? reminderDay(data.date, data.reminder_days) : null
  const p = parseYmd(data.date)
  const weekend = data.date ? isWeekend(data.date) : false
  const daysAhead = p ? Math.round((Date.UTC(p.y, p.m - 1, p.d) - Date.UTC(+today.slice(0, 4), +today.slice(5, 7) - 1, +today.slice(8, 10))) / 86_400_000) : null
  const dateError = errors.scheduled_at ?? errors.date

  return (
    <form onSubmit={submit} noValidate>
      <FormLayout>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
          <FormSection
            n={1}
            id="hf-case"
            title="القضية"
            description={create ? 'القضايا المفتوحة ضمن صلاحيتك فقط.' : 'القضية ثابتة في الجلسة.'}
          >
            {chosen ? (
              <div className="flex min-w-0 flex-col gap-[5px]">
                <GroupLabel id="hf-case-l" required={create}>القضية</GroupLabel>
                <div aria-labelledby="hf-case-l" className="flex items-center gap-3 rounded-[10px] border border-line-input bg-surface-2 px-3 py-2.5">
                  <span aria-hidden="true" className={cn('grid size-9 shrink-0 place-items-center rounded-lg [&>svg]:size-[18px]', TONE.gold)}><Scale /></span>
                  <div className="min-w-0 flex-1">
                    <div data-testid="picked-case" className="flex min-w-0 items-center gap-1.5 font-bold text-ink">
                      <Code>{chosen.number}</Code><span className="truncate">{chosen.subject}</span>
                    </div>
                    <div className="mt-0.5 flex min-w-0 flex-wrap items-center gap-x-1.5 text-[12px] text-subtle">
                      {chosen.client && <PartiesLine ours={chosen.client} clientRole={chosen.client_role} parties={chosen.parties} className="max-w-full" />}
                      {chosen.filed && <span>· قُيّدت {formatDay(chosen.filed)}</span>}
                      {chosen.last && (
                        <span>· آخر جلسة {formatWeekdayDay(chosen.last.date)} ({HEARING_PHASE[chosen.last.phase].label})</span>
                      )}
                    </div>
                  </div>
                  {create && (
                    <button type="button" onClick={() => setData('case_id', '')} className={btn('ghost', 'sm')}>تغيير</button>
                  )}
                </div>
                {errors.case_id && <span role="alert" className="text-[12px] font-semibold text-danger">{errors.case_id}</span>}
              </div>
            ) : (
              <Field id="hf-case-pick" label="القضية" required error={errors.case_id}>
                {(a) => (
                  <Combobox
                    id={a.id}
                    describedBy={a['aria-describedby']}
                    invalid={Boolean(errors.case_id)}
                    options={options}
                    onPick={pickCase}
                    placeholder="رقم القضية، موضوعها أو اسم العميل…"
                    empty={cases.length === 0 ? 'لا قضايا مفتوحة ضمن صلاحيتك' : 'لا قضايا مطابقة'}
                  />
                )}
              </Field>
            )}

            {create && chosen?.missed && (
              <div role="status" className="flex items-start gap-2.5 rounded-[10px] border border-warning-line bg-warning-soft px-3.5 py-3 text-[12.5px] text-warning">
                <TriangleAlert className="mt-px size-4 shrink-0" aria-hidden="true" />
                <div className="min-w-0 flex-1 leading-[1.8]">
                  لهذه القضية جلسة سابقة بلا محضر ({formatWeekdayDay(chosen.missed.date)}).{' '}
                  {chosen.missed.can.addMinutes
                    ? <><Link href={`/hearings/${chosen.missed.id}/minutes`} className={cn(TEXT_LINK, 'text-[12.5px]')}>سجّل محضرها</Link> أولاً — فإن كانت «تأجيل» تُجدوَل التالية من هناك مباشرة.</>
                    : 'يُسجَّل محضرها أولاً — فإن كانت «تأجيل» تُجدوَل التالية من هناك مباشرة.'}
                </div>
              </div>
            )}
          </FormSection>

          <FormSection
            n={2}
            id="hf-when"
            title="الموعد"
            description={(
              <>
                {chosen?.filed ? `بعد تاريخ القيد (${formatDay(chosen.filed)})` : 'بعد تاريخ قيد القضية'}
                {heldOrPast ? ' — والجلسة التي مضى موعدها تُعدَّل دون قيد «لا يسبق اليوم».' : ' ولا يسبق اليوم.'}
                {' '}المحاكم تنعقد من الأحد إلى الخميس.
              </>
            )}
          >
            <FieldGrid>
              <Field
                id="hf-date"
                label="التاريخ"
                required
                error={dateError}
                hint={data.date && !weekend && p ? `${formatDayLong(data.date)}${daysAhead !== null ? ` · ${relativeDays(daysAhead)}` : ''}` : undefined}
              >
                {(a) => (
                  <>
                    <input {...a} type="date" dir="ltr" min={floor || undefined} className={inputClass(Boolean(dateError), true)} value={data.date} onChange={(e) => setData('date', e.target.value)} />
                    {weekend && p && (
                      <span role="status" className="flex items-center gap-[5px] text-[12px] font-semibold text-warning">
                        <TriangleAlert className="size-[13px] shrink-0" aria-hidden="true" />
                        {AR_DAYS[p.weekday]} عطلة المحاكم — هل تقصد الأحد التالي؟
                      </span>
                    )}
                  </>
                )}
              </Field>
              <Field id="hf-time" label="الوقت" required>
                {(a) => <input {...a} type="time" dir="ltr" step={900} className={inputClass(false, true)} value={data.time} onChange={(e) => setData('time', e.target.value)} />}
              </Field>
              <Field id="hf-lawyer" label="المحامي الحاضر" required error={errors.lawyer_id} className="min-[560px]:col-span-2">
                {(a) => (
                  <select {...a} className={selectClass(Boolean(errors.lawyer_id))} value={data.lawyer_id} onChange={(e) => setData('lawyer_id', e.target.value)}>
                    <option value="">اختر المحامي</option>
                    {lawyers.map((l) => (
                      <option key={l.id} value={l.id}>{l.name}{chosen?.lawyer_id === l.id ? ' — محامي القضية' : ''}</option>
                    ))}
                  </select>
                )}
              </Field>
            </FieldGrid>

            {data.date && lawyer && (
              <DayLoadBox
                lawyer={shortName(lawyer.name)}
                date={data.date}
                time={data.time}
                city={court?.city ?? null}
                items={dayLoad ?? null}
                loading={loadingDay}
              />
            )}
          </FormSection>

          <FormSection n={3} id="hf-kind" title="نوع الجلسة ومكانها" description={create ? 'المحكمة والدائرة منقولتان من القضية، وتبقيان قابلتين للتغيير.' : undefined}>
            <div className="flex min-w-0 flex-col gap-[5px]">
              <GroupLabel id="hf-type-l" required>نوع الجلسة</GroupLabel>
              <Segmented
                labelledBy="hf-type-l"
                value={data.type}
                onChange={(v) => setData('type', v)}
                options={hearingTypes.options.map((o) => ({ value: o.value, label: o.label }))}
              />
              {errors.type && <span role="alert" className="text-[12px] font-semibold text-danger">{errors.type}</span>}
            </div>
            <FieldGrid>
              <Field id="hf-court" label="المحكمة" required error={errors.court_id} className="min-[560px]:col-span-2">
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
              <Field id="hf-division" label="الدائرة" error={errors.court_division} className="min-[560px]:col-span-2">
                {(a) => <input {...a} className={inputClass(Boolean(errors.court_division))} value={data.court_division} onChange={(e) => setData('court_division', e.target.value)} maxLength={100} placeholder="مثال: الدائرة التجارية الثانية" />}
              </Field>
            </FieldGrid>
          </FormSection>

          <FormSection n={4} id="hf-remind" title="التذكير والتحضير" description="خيارات التذكير نفسها في الجلسات والمهام.">
            <div className="flex min-w-0 flex-col gap-[5px]">
              <GroupLabel id="hf-rem-l">موعد التذكير</GroupLabel>
              <Segmented
                labelledBy="hf-rem-l"
                value={String(data.reminder_days)}
                onChange={(v) => setData('reminder_days', Number(v))}
                options={reminderOptions}
              />
              <span className="text-[12px] text-subtle">
                {remindOn
                  ? <>يصل التذكير {remindOn === today ? 'اليوم' : formatWeekdayDay(remindOn)} الساعة <span dir="ltr">{REMINDER_HOUR}</span>.</>
                  : 'يُحسب يوم التذكير من تاريخ الجلسة.'}
              </span>
              {errors.reminder_days && <span role="alert" className="text-[12px] font-semibold text-danger">{errors.reminder_days}</span>}
            </div>
            <Field id="hf-notes" label="ما المطلوب تحضيره" optional error={errors.notes}>
              {(a) => <textarea {...a} className={cn(textareaClass(Boolean(errors.notes)), 'min-h-[72px]')} value={data.notes} onChange={(e) => setData('notes', e.target.value)} placeholder="المذكرات والمستندات والشهود…" />}
            </Field>
          </FormSection>

          <FormBar>
            <button type="submit" disabled={processing} className={btn('primary', 'lg')}>
              <Save aria-hidden="true" />{create ? 'جدولة الجلسة' : 'حفظ التعديلات'}
            </button>
            <Link href={cancelHref} className={btn('text', 'md', 'ms-auto')}>إلغاء</Link>
          </FormBar>
        </div>

        <PreviewAside label="ملخص الجلسة">
          <Card labelledBy="hf-summary">
            <CardHead id="hf-summary" tone="gold" icon={<Eye className="size-4" />} title="ملخص الجلسة" />
            <div className="grid gap-2.5 p-4">
              <div className="flex items-center gap-3">
                {data.date
                  ? <HearingLeaf date={data.date} time={data.time} tone="navy" size="md" showYear={false} />
                  : <span aria-hidden="true" className="grid size-[76px] shrink-0 place-items-center rounded-xl border border-dashed border-line-strong text-faint"><CalendarDays className="size-6" /></span>}
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 font-bold text-ink">
                    <span>{data.type ? hearingTypes.label(data.type) : 'نوع الجلسة'}</span>
                    {chosen && <>· <Code>{chosen.number}</Code></>}
                  </div>
                  <div className="text-[12.5px] text-muted">{chosen?.subject ?? 'اختر القضية'}</div>
                </div>
              </div>
              <dl className="grid gap-2 text-[12.5px]">
                {[
                  ['المكان', [court ? (court.city ? `${court.name} · ${court.city}` : court.name) : null, data.court_division || null].filter(Boolean).join(' — ') || '—'],
                  ['المحامي', lawyer ? shortName(lawyer.name) : '—'],
                  ['التذكير', remindOn ? (remindOn === today ? 'اليوم' : formatWeekdayDay(remindOn)) : '—'],
                ].map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-2.5">
                    <dt className="text-muted">{k}</dt>
                    <dd className="text-start font-bold text-ink">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </Card>

          <div className="flex items-start gap-2.5 rounded-[10px] border border-info-line bg-info-soft px-3.5 py-3 text-[13px] text-info">
            <Info className="mt-px size-[18px] shrink-0" aria-hidden="true" />
            <div className="min-w-0 flex-1 leading-[1.8]">
              {create
                ? 'يُذكَّر المحامي الحاضر في يوم التذكير، ويُذكَّر العميل أيضاً إن كانت بوابته مفعّلة.'
                : 'القضية ثابتة في الجلسة. تغيير الموعد أو مهلة التذكير يعيد ضبط التذكير، والجلسة المنعقدة تبقى قابلة للتعديل.'}
            </div>
          </div>
        </PreviewAside>
      </FormLayout>
    </form>
  )
}

/**
 * «جدول المحامي في ذلك اليوم» — the lawyer's other sittings that day, with the
 * gap to this one, and a warning when the gap is short or the court is in
 * another city.
 */
function DayLoadBox({ lawyer, date, time, city, items, loading }: {
  lawyer: string
  date: string
  time: string
  /** The city of the court chosen for this sitting. */
  city: string | null
  items: DayLoadItem[] | null
  loading: boolean
}) {
  return (
    <div aria-live="polite" aria-busy={loading} className="overflow-hidden rounded-xl border border-line">
      <div className="flex items-center gap-2 border-b border-line-2 bg-surface-2 px-3 py-[9px] text-[12.5px] font-extrabold text-navy-900">
        <CalendarDays className="size-4" aria-hidden="true" />
        جدول {lawyer} يوم {formatWeekdayDay(date)}
      </div>
      <ul className={cn('transition-opacity duration-150', loading && 'opacity-50')}>
        {items === null ? (
          <li className="px-3 py-[9px] text-[12.5px] text-subtle">جارٍ جلب جدول اليوم…</li>
        ) : items.length === 0 ? (
          <li className="px-3 py-[9px] text-[12.5px] text-subtle">لا جلسات أخرى له في هذا اليوم.</li>
        ) : items.map((it) => {
          const gap = time ? Math.abs(minutesOf(time) - minutesOf(it.time)) : null
          const far = Boolean(city && it.city && it.city !== city)
          const tight = far || (gap !== null && gap < 120)
          return (
            <li key={it.id} className="grid grid-cols-[52px_minmax(0,1fr)] items-center gap-2.5 border-t border-line-2 px-3 py-[9px] text-[12.5px] first:border-t-0">
              <span dir="ltr" className="text-center font-extrabold tabular-nums text-navy-900">{it.time}</span>
              <span className="flex min-w-0 flex-wrap items-center gap-1.5">
                {it.number && <Code>{it.number}</Code>}
                <span className="text-ink-2">{it.court ?? '—'}</span>
                {gap !== null && (
                  <Pill tone={tight ? 'warning' : 'neutral'}>{far ? 'مدينة أخرى · ' : ''}الفارق {gapText(gap)}</Pill>
                )}
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
