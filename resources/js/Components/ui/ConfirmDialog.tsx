import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { AlertTriangle, Loader2 } from 'lucide-react'
import { BTN, T } from '@/Components/shared/DetailKit'
import { cn } from '@/lib/utils'

/**
 * The app-wide confirmation dialog.
 *
 * Replaces `window.confirm`, which cannot be styled, is not focus-trapped, is
 * blocked by some browsers in iframes, and reads the raw string to screen
 * readers with no title/consequence distinction.
 *
 * Used imperatively so the call site stays a single line:
 *
 *   const { confirm, confirmDialog } = useConfirm()
 *   if (await confirm({ title: '…', message: '…', tone: 'danger' })) router.delete(url)
 *   …
 *   {confirmDialog}
 */

export type ConfirmTone = 'danger' | 'primary' | 'gold'

export interface ConfirmOptions {
  /** The question. A noun phrase naming the record — not "هل أنت متأكد؟". */
  title: string
  /** One sentence stating the consequence. */
  message: ReactNode
  /** The verb, not "موافق". */
  confirmLabel?: string
  cancelLabel?: string
  tone?: ConfirmTone
}

const TONE_CHIP: Record<ConfirmTone, string> = {
  danger:  T.danger,
  primary: 'bg-[#16233f]/[0.06] text-[#27406f]',
  gold:    T.gold,
}

export function useConfirm() {
  const [options, setOptions] = useState<ConfirmOptions | null>(null)
  const resolver = useRef<((ok: boolean) => void) | null>(null)

  const confirm = useCallback((next: ConfirmOptions) => {
    setOptions(next)
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve
    })
  }, [])

  const settle = useCallback((ok: boolean) => {
    resolver.current?.(ok)
    resolver.current = null
    setOptions(null)
  }, [])

  const confirmDialog = (
    <ConfirmDialog
      options={options}
      onCancel={() => settle(false)}
      onConfirm={() => settle(true)}
    />
  )

  return { confirm, confirmDialog }
}

function ConfirmDialog({ options, onCancel, onConfirm }: {
  options: ConfirmOptions | null
  onCancel: () => void
  onConfirm: () => void
}) {
  const panel = useRef<HTMLDivElement>(null)
  const confirmBtn = useRef<HTMLButtonElement>(null)
  const restoreTo = useRef<HTMLElement | null>(null)
  const [busy, setBusy] = useState(false)

  const open = options !== null

  // Focus management: remember the opener, move focus in, put it back on close.
  useEffect(() => {
    if (!open) return
    restoreTo.current = document.activeElement as HTMLElement | null
    confirmBtn.current?.focus()
    setBusy(false)
    return () => restoreTo.current?.focus?.()
  }, [open])

  // Esc closes; Tab is trapped inside the panel.
  useEffect(() => {
    if (!open) return

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault()
        onCancel()
        return
      }
      if (e.key !== 'Tab' || !panel.current) return

      const focusable = panel.current.querySelectorAll<HTMLElement>('button:not([disabled])')
      if (focusable.length === 0) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]

      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [open, onCancel])

  if (typeof document === 'undefined') return null

  const tone = options?.tone ?? 'danger'

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4" dir="rtl">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="absolute inset-0 bg-[#0b1220]/50"
            onClick={onCancel}
          />

          <motion.div
            ref={panel}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
            aria-describedby="confirm-message"
            initial={{ opacity: 0, scale: 0.97, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: 6 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className="relative z-10 w-full max-w-[440px] overflow-hidden rounded-xl border border-[#e3e8f0] bg-white shadow-[0_24px_60px_rgba(11,18,32,0.35)]"
          >
            <div className="flex gap-3.5 p-5">
              <span className={cn('grid size-10 shrink-0 place-items-center rounded-xl', TONE_CHIP[tone])}>
                <AlertTriangle className="size-5" />
              </span>
              <div className="min-w-0 pt-0.5">
                <h2 id="confirm-title" className="text-[15.5px] font-bold text-[#1c2434]">
                  {options?.title}
                </h2>
                <p id="confirm-message" className="mt-1.5 text-[13.5px] leading-relaxed text-[#5b6677]">
                  {options?.message}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#eef1f6] bg-[#fafbfd] px-5 py-3.5">
              <button
                type="button"
                onClick={onCancel}
                className={cn(BTN.ghost, 'px-4 py-2 text-[13px]')}
              >
                {options?.cancelLabel ?? 'إلغاء'}
              </button>
              <button
                ref={confirmBtn}
                type="button"
                disabled={busy}
                onClick={() => { setBusy(true); onConfirm() }}
                className={cn(
                  tone === 'danger' ? BTN.danger : tone === 'gold' ? BTN.gold : BTN.primary,
                  'px-4 py-2 text-[13px]',
                )}
              >
                {busy && <Loader2 className="size-4 animate-spin" />}
                {options?.confirmLabel ?? 'تأكيد'}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
