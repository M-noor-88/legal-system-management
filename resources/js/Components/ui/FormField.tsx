import { AlertCircle } from 'lucide-react'
import { cn } from '@/lib/utils'

interface FormFieldProps {
  label:       string
  error?:      string
  required?:   boolean
  helper?:     string
  className?:  string
  /** Ties the label to its control. Pass the same value as the input's `id`. */
  htmlFor?:    string
  /**
   * Id given to the error/helper paragraph so the control can point at it with
   * `aria-describedby` — without this a screen reader announces the field as
   * invalid but never reads why.
   */
  describedById?: string
  children:    React.ReactNode
}

export function FormField({ label, error, required, helper, className, htmlFor, describedById, children }: FormFieldProps) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={htmlFor} className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
        {label}
        {required && <span className="text-rose-500 mr-0.5" aria-hidden="true">*</span>}
        {required && <span className="sr-only"> (مطلوب)</span>}
      </label>
      {children}
      {error && (
        <p id={describedById} className="text-xs text-rose-600 flex items-center gap-1">
          <AlertCircle className="size-3 flex-shrink-0" />
          {error}
        </p>
      )}
      {!error && helper && (
        <p id={describedById} className="text-xs text-slate-500">{helper}</p>
      )}
    </div>
  )
}

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  error?: boolean
}

export function Input({ className, error, ...props }: InputProps) {
  return (
    <input
      className={cn(
        'h-10 w-full border rounded-md px-3 text-sm bg-white',
        'focus:outline-none focus:ring-2 focus:ring-[#111d3c]/20 focus:border-[#111d3c]',
        'transition-colors duration-150 placeholder:text-slate-400',
        error
          ? 'border-rose-400 focus:ring-rose-200 focus:border-rose-500'
          : 'border-slate-200',
        className,
      )}
      {...props}
    />
  )
}

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  error?: boolean
}

export function Select({ className, error, children, ...props }: SelectProps) {
  return (
    <select
      className={cn(
        'h-10 w-full border rounded-md px-3 text-sm bg-white',
        'focus:outline-none focus:ring-2 focus:ring-[#111d3c]/20 focus:border-[#111d3c]',
        'transition-colors duration-150',
        error
          ? 'border-rose-400 focus:ring-rose-200'
          : 'border-slate-200',
        className,
      )}
      {...props}
    >
      {children}
    </select>
  )
}

interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  error?: boolean
}

export function Textarea({ className, error, ...props }: TextareaProps) {
  return (
    <textarea
      className={cn(
        'w-full border rounded-md px-3 py-2.5 text-sm bg-white resize-y min-h-[100px]',
        'focus:outline-none focus:ring-2 focus:ring-[#111d3c]/20 focus:border-[#111d3c]',
        'transition-colors duration-150 placeholder:text-slate-400',
        error
          ? 'border-rose-400 focus:ring-rose-200'
          : 'border-slate-200',
        className,
      )}
      {...props}
    />
  )
}
