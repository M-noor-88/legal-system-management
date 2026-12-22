import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { MoreHorizontal } from 'lucide-react'
import { useAnchoredPanel } from '@/Components/ui/useAnchoredPanel'
import { cn } from '@/lib/utils'

/**
 * Overflow menu for row / record actions — the `⋯` that holds everything which
 * doesn't earn a permanent inline button.
 *
 * Actions are declared as data, not JSX, so the same array can be reused by a
 * table row and a detail header. An action the user may not perform is left out
 * of the array entirely (permission-shaped, never a greyed-out tease).
 */

export interface MenuAction {
  key: string
  label: string
  icon?: ReactNode
  onSelect: () => void
  /** Renders in danger tone, separated by a rule from the actions above it. */
  danger?: boolean
}

export function ActionMenu({ actions, label = 'إجراءات أخرى', align = 'end' }: {
  actions: MenuAction[]
  label?: string
  /** Which edge of the trigger the panel is pinned to (logical, RTL-safe). */
  align?: 'start' | 'end'
}) {
  const [open, setOpen] = useState(false)
  const wrap = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const menuId = useId()
  // Portalled + fixed: a record cover's `overflow-hidden` used to clip the panel.
  const panelStyle = useAnchoredPanel(open, trigger, panel, { align, gap: 4 })

  useEffect(() => {
    if (!open) return

    function onPointerDown(e: MouseEvent) {
      const target = e.target as Node
      if (!wrap.current?.contains(target) && !panel.current?.contains(target)) setOpen(false)
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setOpen(false)
        trigger.current?.focus()
      }
    }

    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    // Focus the first item so the menu is operable from the keyboard.
    panel.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus()

    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  if (actions.length === 0) return null

  return (
    <div ref={wrap} className="relative inline-block">
      <button
        ref={trigger}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={(e) => { e.stopPropagation(); setOpen((v) => !v) }}
        className={cn(
          'grid size-8 place-items-center rounded-lg border border-transparent text-[#8a94a6] transition-colors',
          'hover:border-[#e3e8f0] hover:bg-[#f7f9fc] hover:text-[#1e2f54]',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1e2f54]/30',
          open && 'border-[#e3e8f0] bg-[#f7f9fc] text-[#1e2f54]',
        )}
      >
        <MoreHorizontal className="size-4" />
      </button>

      {open && createPortal(
        <div
          ref={panel}
          id={menuId}
          role="menu"
          aria-label={label}
          onClick={(e) => e.stopPropagation()}
          style={panelStyle}
          className={cn(
            'z-50 min-w-[190px] overflow-hidden rounded-lg border border-[#e3e8f0] bg-white py-1',
            'shadow-[0_12px_32px_rgba(22,35,63,0.16)]',
          )}
        >
          {actions.map((action, i) => {
            const startsDangerGroup = action.danger && !actions[i - 1]?.danger && i > 0
            return (
              <button
                key={action.key}
                type="button"
                role="menuitem"
                onClick={() => { setOpen(false); action.onSelect() }}
                className={cn(
                  'flex w-full items-center gap-2.5 px-3.5 py-2 text-start text-[13px] font-medium transition-colors',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1e2f54]/25',
                  action.danger
                    ? 'text-[#d24a4a] hover:bg-[#fbe7e7]'
                    : 'text-[#1c2434] hover:bg-[#f7f9fc]',
                  startsDangerGroup && 'mt-1 border-t border-[#eef1f6] pt-2.5',
                )}
              >
                {action.icon && <span className="shrink-0 text-current opacity-80">{action.icon}</span>}
                {action.label}
              </button>
            )
          })}
        </div>,
        document.body,
      )}
    </div>
  )
}
