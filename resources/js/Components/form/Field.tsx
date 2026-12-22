import type { ReactNode } from 'react'
import { CircleAlert } from 'lucide-react'
import { cn } from '@/lib/utils'

/** The props a control needs to be named and described by its Field. */
export interface FieldA11y {
  id: string
  'aria-describedby'?: string
  'aria-invalid'?: true
}

/**
 * One labelled form field. The label is a real `<label htmlFor>`; the hint and
 * the error are tied to the control with `aria-describedby`, and an error sets
 * `aria-invalid` — so a screen reader hears what is wrong, not only the eye.
 *
 * The control is a render prop receiving those attributes:
 * `<Field id="c-name" label="الاسم">{(a) => <input {...a} className={inputClass()} />}</Field>`
 */
export function Field({ id, label, required, optional, hint, error, className, children }: {
  id: string
  label: ReactNode
  required?: boolean
  optional?: boolean
  hint?: ReactNode
  error?: string | null
  className?: string
  children: (a11y: FieldA11y) => ReactNode
}) {
  const hintId = hint ? `${id}-hint` : undefined
  const errorId = error ? `${id}-error` : undefined
  const describedBy = [errorId, hintId].filter(Boolean).join(' ') || undefined

  return (
    <div className={cn('flex min-w-0 flex-col gap-[5px]', className)}>
      <label htmlFor={id} className="text-[12.5px] font-bold text-ink-2">
        {label}
        {required && <span aria-hidden="true" className="ms-0.5 text-danger">*</span>}
        {optional && <span className="ms-1 text-[11px] font-semibold text-faint">اختياري</span>}
      </label>
      {children({ id, 'aria-describedby': describedBy, ...(error ? { 'aria-invalid': true as const } : {}) })}
      {error && (
        <span id={errorId} className="flex items-center gap-[5px] text-[12px] font-semibold text-danger">
          <CircleAlert className="size-[13px] shrink-0" aria-hidden="true" />
          {error}
        </span>
      )}
      {hint && <span id={hintId} className="text-[12px] leading-[1.6] text-subtle">{hint}</span>}
    </div>
  )
}

/** A group label for a control that is not a single input (a radiogroup, a switch row). */
export function GroupLabel({ id, children, required }: { id: string; children: ReactNode; required?: boolean }) {
  return (
    <span id={id} className="text-[12.5px] font-bold text-ink-2">
      {children}
      {required && <span aria-hidden="true" className="ms-0.5 text-danger">*</span>}
    </span>
  )
}

const CONTROL =
  'w-full rounded-[9px] border bg-white text-[13.5px] text-ink placeholder:text-placeholder ' +
  'focus:border-navy-700 focus:outline-none focus:ring-[3px] focus:ring-navy-800/12'

/** Text input classes. `ltr` sets numbers and addresses left-to-right, right-aligned. */
export function inputClass(error?: boolean, ltr?: boolean): string {
  return cn(
    CONTROL, 'h-10 px-3',
    error ? 'border-danger ring-[3px] ring-danger/10' : 'border-line-input',
    ltr && 'text-right tabular-nums [direction:ltr]',
  )
}

export function selectClass(error?: boolean): string {
  return cn(CONTROL, 'h-10 appearance-none pe-8 ps-3', error ? 'border-danger ring-[3px] ring-danger/10' : 'border-line-input')
}

export function textareaClass(error?: boolean): string {
  return cn(CONTROL, 'min-h-[92px] resize-y px-3 py-2.5 leading-[1.8]', error ? 'border-danger ring-[3px] ring-danger/10' : 'border-line-input')
}
