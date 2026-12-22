import { useEffect, type FormEvent } from 'react'
import { useForm } from '@inertiajs/react'
import { Archive, TriangleAlert } from 'lucide-react'
import { Dialog } from '@/Components/ui/Dialog'
import { Field, GroupLabel, textareaClass } from '@/Components/form/Field'
import { Segmented } from '@/Components/form/Segmented'
import { Code } from '@/Components/dashboard/kit'
import { btn } from '@/Components/ui/buttonStyles'
import { countNoun, formatWeekdayDay } from '@/lib/format'
import type { CaseHearing } from '@/types/cases'

type Outcome = 'won' | 'lost' | 'settled'

const SITTINGS = { one: 'جلسة قادمة واحدة', two: 'جلستان قادمتان', few: 'جلسات قادمة', many: 'جلسة قادمة' }

/**
 * Closing a case: the outcome, an optional note, and a warning when sittings
 * are still on the calendar — closing cancels every upcoming one (the server
 * counts them with the same query it cancels with).
 */
export function CloseCaseDialog({ caseId, number, open, onClose, scheduled, upcoming = null }: {
  caseId: string
  number: string
  open: boolean
  onClose: () => void
  /** The next scheduled sitting the viewer can see, if any — for its date. */
  scheduled: CaseHearing | null
  /** How many upcoming sittings closing will cancel (server count); null when not sent. */
  upcoming?: number | null
}) {
  const count = upcoming ?? (scheduled ? 1 : 0)
  const form = useForm<{ outcome: Outcome | ''; note: string }>({ outcome: '', note: '' })
  const { data, setData, errors, processing } = form

  useEffect(() => {
    if (open) { form.reset(); form.clearErrors?.() }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  function submit(e: FormEvent) {
    e.preventDefault()
    form.post(`/cases/${caseId}/close`, { preserveScroll: true, onSuccess: () => onClose() })
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      tone="warning"
      icon={<Archive />}
      title={<>إغلاق القضية <Code>{number}</Code></>}
      description="تُغلق القضية ويُبلَّغ العميل بالنتيجة. تبقى الجلسات والمستندات للقراءة."
      footer={(
        <>
          <button type="submit" form="close-form" disabled={processing || !data.outcome} className={btn('danger')}>إغلاق القضية</button>
          <button type="button" onClick={onClose} className={btn('ghost')}>تراجع</button>
        </>
      )}
    >
      <form id="close-form" onSubmit={submit} noValidate className="grid gap-3.5">
        <div className="flex flex-col gap-[5px]">
          <GroupLabel id="close-outcome" required>النتيجة</GroupLabel>
          <Segmented<Outcome>
            labelledBy="close-outcome"
            value={data.outcome}
            onChange={(v) => setData('outcome', v)}
            options={[{ value: 'won', label: 'فوز' }, { value: 'lost', label: 'خسارة' }, { value: 'settled', label: 'تسوية' }]}
          />
          {errors.outcome && <span role="alert" className="text-[12px] font-semibold text-danger">{errors.outcome}</span>}
        </div>
        <Field id="close-note" label="ملاحظة الإغلاق" optional error={errors.note}>
          {(a) => <textarea {...a} className={textareaClass(Boolean(errors.note))} value={data.note} onChange={(e) => setData('note', e.target.value)} maxLength={2000} placeholder="منطوق الحكم أو بنود الصلح…" />}
        </Field>
        {count > 0 && (
          <div className="flex items-start gap-2.5 rounded-[10px] border border-warning-line bg-warning-soft px-3.5 py-3 text-[12.5px] text-warning">
            <TriangleAlert className="mt-px size-4 shrink-0" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              ستُلغى <b>{countNoun(count, SITTINGS)}</b> تلقائياً بالإغلاق
              {scheduled && <> (أقربها <b>{formatWeekdayDay(scheduled.date)}</b>)</>}
              ، ولن تُرسل عنها تذكيرات.
            </div>
          </div>
        )}
      </form>
    </Dialog>
  )
}
