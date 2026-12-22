import { useEffect, useId, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { TONE } from '@/Components/dashboard/kit'
import type { ToneKey } from '@/lib/statuses'

/**
 * A form or decision in a native `<dialog>` opened with `showModal()`: the
 * browser supplies the focus trap, Esc, the inert background and the backdrop
 * — none of which a hand-rolled overlay gets right by default (UI-07).
 *
 * Confirmations that only need «yes / no» keep using `useConfirm`.
 */
export function Dialog({ open, onClose, title, description, icon, tone = 'navy', children, footer, className }: {
  open: boolean
  onClose: () => void
  title: ReactNode
  description?: ReactNode
  icon?: ReactNode
  tone?: ToneKey
  children?: ReactNode
  /** The action row — primary first. */
  footer?: ReactNode
  className?: string
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const descId = useId()

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (open && !el.open) {
      // jsdom has no showModal(); the attribute is the same state without the top layer.
      if (typeof el.showModal === 'function') el.showModal()
      else el.setAttribute('open', '')
    } else if (!open && el.open) {
      if (typeof el.close === 'function') el.close()
      else el.removeAttribute('open')
    }
  }, [open])

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={description ? descId : undefined}
      // Esc fires `cancel`; let the parent own the state instead of the browser.
      onCancel={(e) => { e.preventDefault(); onClose() }}
      onClick={(e) => { if (e.target === ref.current) onClose() }}
      className={cn(
        'm-auto w-[min(560px,calc(100vw-32px))] rounded-[14px] border-0 p-0 text-ink shadow-pop backdrop:bg-navy-950/40',
        className,
      )}
    >
      <div className="flex items-start gap-3 border-b border-line-2 px-[18px] py-4">
        {icon && <span aria-hidden="true" className={cn('grid size-[34px] shrink-0 place-items-center rounded-[9px] [&>svg]:size-[17px]', TONE[tone])}>{icon}</span>}
        <div className="min-w-0 flex-1">
          <h2 id={titleId} className="text-[16px] font-extrabold text-navy-900">{title}</h2>
          {description && <p id={descId} className="mt-0.5 text-[12.5px] text-subtle">{description}</p>}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="إغلاق"
          className="grid size-8 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-navy-50 hover:text-navy-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-500/70"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>
      {children && <div className="grid gap-3.5 px-[18px] py-4">{children}</div>}
      {footer && <div className="flex flex-wrap gap-2 rounded-b-[14px] border-t border-line-2 bg-surface-2 px-[18px] py-3">{footer}</div>}
    </dialog>
  )
}
