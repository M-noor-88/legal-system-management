import { useMemo, type FormEvent, type ReactNode } from 'react'
import { Head, Link, useForm } from '@inertiajs/react'
import { CalendarClock, Clock, FileText, Gavel, History, Hourglass, Save, Scale } from 'lucide-react'
import AppLayout from '@/Layouts/AppLayout'
import { PageHead } from '@/Components/list/PageHead'
import { Card, CardHead, Code, Pill } from '@/Components/dashboard/kit'
import { FieldGrid, FormSection } from '@/Components/form/FormSection'
import { Field, GroupLabel, inputClass, selectClass, textareaClass } from '@/Components/form/Field'
import { ChoiceCards } from '@/Components/form/ChoiceCards'
import { Segmented } from '@/Components/form/Segmented'
import { FormBar, FormLayout, PreviewAside } from '@/Components/form/FormBar'
import { useResult } from '@/Components/hearings/SheetCards'
import { btn } from '@/Components/ui/buttonStyles'
import { useLookup } from '@/lib/lookups'
import { addDaysYmd, formatDayLong, formatWeekdayDay } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { PageProps } from '@/types/inertia'
import type { HearingIdentity, HearingTask, NextHearing, PreviousHearing } from '@/types/hearings'

interface Props extends PageProps {
  hearing: HearingIdentity
  previous: PreviousHearing | null
  next: NextHearing | null
  /** Absent without `tasks.view`. */
  tasks?: HearingTask[]
  can: { scheduleNext: boolean; createTask: boolean }
}

interface MinutesForm {
  result: string
  client_attendance: string
  proceedings: string
  court_decision: string
  next_action: string
  /** `YYYY-MM-DD` and `HH:mm` — a calendar day and a clock time, never an ISO round trip (DATA-01). */
  next_hearing_at: string
  next_time: string
  next_type: string
  schedule_next: boolean
  create_task: boolean
  [key: string]: string | boolean
}

/** An icon per known result; an administrator's own result gets the document. */
const RESULT_ICON: Record<string, ReactNode> = {
  heard: <Scale />,
  postponed: <Clock />,
  reserved: <Hourglass />,
  judgment_issued: <Gavel />,
}

/** The first name and the last — «ماجد الحمدان». */
function shortName(name: string): string {
  const words = name.trim().split(/\s+/).filter((w) => w !== 'بن' && w !== 'بنت')
  return words.length > 2 ? `${words[0]} ${words[words.length - 1]}` : name
}

/**
 * «محضر الجلسة» — what happened at the sitting. Saving is one step on the
 * server: the minutes, the hearing turning «منعقدة», and — when asked — the
 * next sitting a postponement points at and a task for the next action.
 */
export default function HearingMinutes({ hearing: h, previous, next, tasks, can }: Props) {
  const results = useLookup('hearing_result')
  const attendance = useLookup('client_attendance')
  const hearingTypes = useLookup('hearing_type')
  const resultView = useResult()
  const existing = h.minutes
  const editing = existing !== null

  const form = useForm<MinutesForm>({
    result: existing?.result ?? '',
    client_attendance: existing?.attendance ?? '',
    proceedings: existing?.proceedings ?? '',
    court_decision: existing?.decision ?? '',
    next_action: existing?.nextAction ?? '',
    next_hearing_at: existing?.nextDate ?? '',
    next_time: existing?.nextTime ?? h.time,
    next_type: h.type,
    // A sitting already on the calendar after this one needs no second one;
    // correcting old minutes schedules nothing unless asked again.
    schedule_next: can.scheduleNext && !editing && next === null,
    create_task: false,
  })
  const { data, setData, errors, processing } = form
  const postponed = data.result === 'postponed'
  const lawyer = h.lawyer ? shortName(h.lawyer.name) : 'المحامي الحاضر'

  const choices = useMemo(() => results.options.map((o) => ({
    value: o.value,
    title: o.label,
    icon: RESULT_ICON[o.value] ?? <FileText />,
    tone: resultView(o.value).tone,
  // eslint-disable-next-line react-hooks/exhaustive-deps
  })), [results.options])

  function submit(e: FormEvent) {
    e.preventDefault()
    form.transform((d) => ({
      ...d,
      next_hearing_at: d.result === 'postponed' ? d.next_hearing_at : '',
      next_time: d.result === 'postponed' ? d.next_time : '',
      next_type: d.result === 'postponed' ? d.next_type : '',
      schedule_next: d.result === 'postponed' && d.schedule_next,
      create_task: d.create_task && d.next_action.trim() !== '',
    }))
    if (editing) form.put(`/hearings/${h.id}/minutes`)
    else form.post(`/hearings/${h.id}/minutes`)
  }

  const taskDue = postponed && data.next_hearing_at
    ? 'تستحق قبل الجلسة التالية بيومين'
    : 'تستحق بعد سبعة أيام'
  const c = h.case
  const sub = [h.court?.label, hearingTypes.label(h.type)].filter(Boolean).join(' · ')

  return (
    <AppLayout title="المحضر">
      <Head title={`محضر جلسة ${formatDayLong(h.date)}`} />

      <div className="px-4 pb-12 pt-4 sm:px-6 sm:pb-14 sm:pt-[22px]">
        <PageHead
          icon={<FileText />}
          title={`محضر جلسة ${formatDayLong(h.date)}`}
          sub={<>{c && <><Code>{c.number}</Code> {c.subject} · </>}{sub}</>}
        />

        <form onSubmit={submit} noValidate>
          <FormLayout>
            <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
              <FormSection n={1} id="mf-result" title={<>نتيجة الجلسة<span aria-hidden="true" className="ms-0.5 text-danger">*</span></>} description="من البيانات الرئيسية «نتيجة الجلسة».">
                <ChoiceCards
                  layout="tiles"
                  label="نتيجة الجلسة"
                  value={data.result}
                  onChange={(v) => setData('result', v)}
                  choices={choices}
                />
                {errors.result && <span role="alert" className="text-[12px] font-semibold text-danger">{errors.result}</span>}

                <div className="flex min-w-0 flex-col gap-[5px]">
                  <GroupLabel id="mf-att-l">حضور الموكّل</GroupLabel>
                  <Segmented
                    labelledBy="mf-att-l"
                    value={data.client_attendance}
                    onChange={(v) => setData('client_attendance', v)}
                    options={attendance.options.map((o) => ({ value: o.value, label: o.label }))}
                  />
                </div>

                {postponed && (
                  <div role="group" aria-labelledby="mf-next-t" className="grid gap-3 rounded-xl border-[1.5px] border-gold-200 bg-gold-50 p-3.5">
                    <div className="flex items-center gap-2">
                      <CalendarClock className="size-4 text-gold-700" aria-hidden="true" />
                      <b id="mf-next-t" className="text-navy-900">الجلسة التالية</b>
                    </div>
                    <FieldGrid>
                      <Field id="mf-next-date" label="التاريخ" required error={errors.next_hearing_at}>
                        {(a) => <input {...a} type="date" dir="ltr" min={addDaysYmd(h.date, 1)} className={inputClass(Boolean(errors.next_hearing_at), true)} value={data.next_hearing_at} onChange={(e) => setData('next_hearing_at', e.target.value)} />}
                      </Field>
                      <Field id="mf-next-time" label="الوقت" error={errors.next_time}>
                        {(a) => <input {...a} type="time" dir="ltr" step={900} className={inputClass(Boolean(errors.next_time), true)} value={data.next_time} onChange={(e) => setData('next_time', e.target.value)} />}
                      </Field>
                      <Field id="mf-next-type" label="نوعها" error={errors.next_type} className="min-[560px]:col-span-2">
                        {(a) => (
                          <select {...a} className={selectClass(Boolean(errors.next_type))} value={data.next_type} onChange={(e) => setData('next_type', e.target.value)}>
                            {hearingTypes.options.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                          </select>
                        )}
                      </Field>
                    </FieldGrid>
                    {can.scheduleNext ? (
                      <label className="flex cursor-pointer items-start gap-2 text-[12.5px] leading-[1.6] text-ink-2">
                        <input type="checkbox" checked={data.schedule_next} onChange={(e) => setData('schedule_next', e.target.checked)} className="mt-0.5 size-4 shrink-0 accent-navy-800" />
                        <span>
                          جدوِل الجلسة التالية الآن بالمحكمة والدائرة والمحامي أنفسهم، مع تذكير قبل يوم.{' '}
                          <span className="text-muted">(بدونه يُحفظ التاريخ في المحضر فقط)</span>
                          {next && <span className="block text-muted">للقضية جلسة مجدولة بعد هذه: {formatWeekdayDay(next.date)} <span dir="ltr">{next.time}</span>.</span>}
                        </span>
                      </label>
                    ) : (
                      <p className="text-[12.5px] text-muted">يُحفظ التاريخ في المحضر، وتُجدوَل الجلسة ممن يملك صلاحية الجدولة.</p>
                    )}
                  </div>
                )}
              </FormSection>

              <FormSection n={2} id="mf-what" title="ما جرى في الجلسة">
                <Field id="mf-proceedings" label="الوقائع" required error={errors.proceedings}>
                  {(a) => <textarea {...a} className={textareaClass(Boolean(errors.proceedings))} value={data.proceedings} onChange={(e) => setData('proceedings', e.target.value)} placeholder="ما قُدّم وما طلبته الدائرة وما دفع به الخصم…" />}
                </Field>
                <div className="grid grid-cols-1 gap-x-4 gap-y-3.5 min-[900px]:grid-cols-2">
                  <Field id="mf-decision" label="قرار المحكمة" optional error={errors.court_decision}>
                    {(a) => <textarea {...a} className={cn(textareaClass(Boolean(errors.court_decision)), 'min-h-[80px]')} value={data.court_decision} onChange={(e) => setData('court_decision', e.target.value)} placeholder="منطوق القرار أو التوجيه" />}
                  </Field>
                  <div className="flex min-w-0 flex-col gap-2">
                    <Field id="mf-action" label="الإجراء التالي" optional error={errors.next_action}>
                      {(a) => <textarea {...a} className={cn(textareaClass(Boolean(errors.next_action)), 'min-h-[80px]')} value={data.next_action} onChange={(e) => setData('next_action', e.target.value)} placeholder="ما يجب عمله قبل الجلسة التالية" />}
                    </Field>
                    {can.createTask && (
                      <label className="flex cursor-pointer items-start gap-2 text-[12.5px] leading-[1.6] text-ink-2">
                        <input
                          type="checkbox"
                          checked={data.create_task}
                          disabled={data.next_action.trim() === ''}
                          onChange={(e) => setData('create_task', e.target.checked)}
                          className="mt-0.5 size-4 shrink-0 accent-navy-800 disabled:opacity-50"
                        />
                        <span className={cn(data.next_action.trim() === '' && 'text-faint')}>أنشئ مهمة بهذا الإجراء لـ{lawyer} {taskDue}</span>
                      </label>
                    )}
                  </div>
                </div>
              </FormSection>

              <FormBar>
                <button type="submit" disabled={processing} className={btn('primary', 'lg')}>
                  <Save aria-hidden="true" />{editing ? 'حفظ التعديلات' : 'حفظ المحضر'}
                </button>
                <span className="text-[12.5px] text-subtle">يُحفظ المحضر وتصبح الجلسة «منعقدة» في خطوة واحدة.</span>
                <Link href={`/hearings/${h.id}`} className={btn('text', 'md', 'ms-auto')}>إلغاء</Link>
              </FormBar>
            </div>

            <PreviewAside label="ما سبق هذه الجلسة">
              {previous ? (
                <Card weight="soft" labelledBy="mf-prev">
                  <CardHead id="mf-prev" icon={<History className="size-4" />} title="الجلسة السابقة" subtitle={`${formatWeekdayDay(previous.date)} · ${hearingTypes.label(previous.type)}`} />
                  <div className="grid gap-2 px-4 py-3.5 text-[12.5px] leading-[1.8]">
                    {previous.minutes?.result && (
                      <span className="justify-self-start"><Pill tone={resultView(previous.minutes.result).tone}>{resultView(previous.minutes.result).label}</Pill></span>
                    )}
                    {previous.minutes?.proceedings && <p className="text-ink">{previous.minutes.proceedings}</p>}
                    {previous.minutes?.nextAction && <p className="text-muted">الإجراء التالي: {previous.minutes.nextAction}</p>}
                    {!previous.minutes && <p className="text-subtle">لم يُسجَّل محضر لتلك الجلسة.</p>}
                  </div>
                </Card>
              ) : (
                <Card weight="soft" labelledBy="mf-first">
                  <CardHead id="mf-first" icon={<Gavel className="size-4" />} title="أول جلسة في القضية" subtitle="لا جلسة منعقدة قبلها" />
                </Card>
              )}
              {tasks && (
                <Card weight="soft" labelledBy="mf-tasks">
                  <h2 id="mf-tasks" className="px-4 pb-1.5 pt-3.5 text-[11px] font-extrabold tracking-[0.04em] text-muted">مهام مفتوحة على القضية</h2>
                  {tasks.length === 0 ? (
                    <p className="px-4 pb-3.5 text-[12.5px] text-subtle">لا مهام مفتوحة.</p>
                  ) : (
                    <ul className="pb-2.5">
                      {tasks.map((t) => (
                        <li key={t.id} className="grid grid-cols-[22px_minmax(0,1fr)] items-center gap-2 px-4 py-1.5 text-[12.5px] text-ink-2">
                          <span aria-hidden="true" className="size-5 rounded-full border-[1.5px] border-line-strong" />
                          <span>{t.title} · {t.days < 0 ? 'متأخرة' : `تستحق ${formatWeekdayDay(t.due)}`}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </Card>
              )}
            </PreviewAside>
          </FormLayout>
        </form>
      </div>
    </AppLayout>
  )
}
