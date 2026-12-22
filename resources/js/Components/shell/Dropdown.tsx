import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useAnchoredPanel } from '@/Components/ui/useAnchoredPanel'
import { cn } from '@/lib/utils'

/**
 * A header dropdown — the «إنشاء» menu, the account menu, the bell's panel.
 *
 * Behaviour every one of them needs and none should re-implement:
 *  - the trigger carries `aria-haspopup` / `aria-expanded` / `aria-controls`;
 *  - outside pointer-down and Escape close it, and Escape returns focus to the
 *    trigger;
 *  - a `menu` panel focuses its first item on open and moves with ↑ ↓ Home End;
 *  - Tab out of the panel closes it, so focus never strands in a hidden panel.
 *
 * The panel pins to the trigger's inline END edge — in this RTL app that is the
 * left, so a dropdown near the header's left end opens into the page. It is
 * portalled to <body> (`useAnchoredPanel`), so an `overflow-hidden` record cover
 * can no longer clip it.
 */
export function Dropdown({
  label,
  trigger,
  triggerClassName,
  panelClassName,
  role = 'menu',
  onOpenChange,
  children,
}: {
  label: string
  trigger: ReactNode
  triggerClassName: string
  panelClassName?: string
  role?: 'menu' | 'dialog'
  onOpenChange?: (open: boolean) => void
  children: (close: () => void) => ReactNode
}) {
  const [open, setOpen] = useState(false)
  const wrap = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const panelId = useId()
  const panelStyle = useAnchoredPanel(open, button, panel, { gap: 10 })

  // Held in a ref so a parent passing an inline callback cannot re-run the
  // open effect on every render — which would yank focus back to the first item.
  const onOpenChangeRef = useRef(onOpenChange)
  onOpenChangeRef.current = onOpenChange

  const setOpenState = useCallback((next: boolean) => {
    setOpen(next)
    onOpenChangeRef.current?.(next)
  }, [])

  const close = useCallback((refocus = false) => {
    setOpenState(false)
    if (refocus) button.current?.focus()
  }, [setOpenState])

  useEffect(() => {
    if (!open) return

    function onPointerDown(e: MouseEvent) {
      const target = e.target as Node
      if (!wrap.current?.contains(target) && !panel.current?.contains(target)) close()
    }
    function onKey(e: globalThis.KeyboardEvent) {
      if (e.key === 'Escape') {
        e.stopPropagation()
        close(true)
      }
    }

    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKey)

    if (role === 'menu') {
      panel.current?.querySelector<HTMLElement>('[role="menuitem"]:not([aria-disabled="true"])')?.focus()
    }

    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open, role, close])

  function onPanelKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === 'Tab') {
      // The panel lives at the end of <body>; hand focus back to the trigger
      // first so the browser's own Tab move continues from there, as before.
      close(true)
      return
    }
    if (role !== 'menu') return

    const items = Array.from(panel.current?.querySelectorAll<HTMLElement>('[role="menuitem"]:not([aria-disabled="true"])') ?? [])
    if (items.length === 0) return

    const at = items.indexOf(document.activeElement as HTMLElement)
    let next: HTMLElement | undefined

    if (e.key === 'ArrowDown') next = items[(at + 1) % items.length]
    else if (e.key === 'ArrowUp') next = items[(at - 1 + items.length) % items.length]
    else if (e.key === 'Home') next = items[0]
    else if (e.key === 'End') next = items[items.length - 1]

    if (next) {
      e.preventDefault()
      next.focus()
    }
  }

  return (
    <div ref={wrap} className="relative">
      <button
        ref={button}
        type="button"
        aria-label={label}
        aria-haspopup={role === 'menu' ? 'menu' : 'dialog'}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => setOpenState(!open)}
        className={triggerClassName}
      >
        {trigger}
      </button>

      {open && createPortal(
        <div
          ref={panel}
          id={panelId}
          role={role}
          aria-label={label}
          onKeyDown={onPanelKeyDown}
          style={panelStyle}
          className={cn(
            'z-50 rounded-xl border border-line bg-white shadow-pop',
            panelClassName,
          )}
        >
          {children(() => close(true))}
        </div>,
        document.body,
      )}
    </div>
  )
}

/** The shared look of a menu row — a link, a button, or a «قريباً» placeholder. */
export const MENU_ITEM_CLASS =
  'flex w-full min-h-9 items-center gap-2.5 rounded-lg px-2.5 text-start text-[13px] text-ink-2 transition-colors ' +
  'hover:bg-navy-50 hover:text-navy-900 focus-visible:bg-navy-50 focus-visible:text-navy-900 focus-visible:outline-none'
