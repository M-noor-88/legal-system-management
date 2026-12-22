import { useLayoutEffect, useState, type CSSProperties, type RefObject } from 'react'

/** Keep this far from the viewport edge. */
const EDGE = 8

/**
 * Positions a floating panel (rendered in a portal on `document.body`) against
 * its trigger with `position: fixed`.
 *
 * Why a portal: record covers (`Masthead`, `RecordMasthead`) and table wrappers
 * carry `overflow-hidden` / `overflow-x-auto` for their rounded spine and their
 * scroll — an `absolute` panel inside them is clipped at the card edge and looks
 * as if it sits behind the next card. Outside the tree, nothing can clip it.
 *
 * The panel pins to the trigger's inline END edge by default (the left, in this
 * RTL app), flips above the trigger when there is no room below, and is clamped
 * inside the viewport. It follows the trigger on scroll and resize.
 */
export function useAnchoredPanel(
  open: boolean,
  anchor: RefObject<HTMLElement | null>,
  panel: RefObject<HTMLElement | null>,
  { align = 'end', gap = 4 }: { align?: 'start' | 'end'; gap?: number } = {},
): CSSProperties {
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null)

  useLayoutEffect(() => {
    if (!open) {
      setPos(null)
      return
    }

    function place() {
      const a = anchor.current
      const p = panel.current
      if (!a || !p) return

      const r = a.getBoundingClientRect()
      const w = p.offsetWidth
      const h = p.offsetHeight
      const vw = document.documentElement.clientWidth || window.innerWidth
      const vh = window.innerHeight
      const rtl = getComputedStyle(a).direction === 'rtl'

      // Inline end = left in RTL, right in LTR; start is the mirror.
      const pinLeft = (align === 'end') === rtl
      let left = pinLeft ? r.left : r.right - w
      left = Math.min(Math.max(left, EDGE), Math.max(EDGE, vw - w - EDGE))

      let top = r.bottom + gap
      if (top + h > vh - EDGE && r.top - gap - h >= EDGE) top = r.top - gap - h

      setPos((prev) => (prev && prev.top === top && prev.left === left ? prev : { top, left }))
    }

    place()
    window.addEventListener('resize', place)
    // Capture: a scroll inside any container moves the trigger too.
    window.addEventListener('scroll', place, true)

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(place) : null
    if (ro && panel.current) ro.observe(panel.current)

    return () => {
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
      ro?.disconnect()
    }
  }, [open, align, gap, anchor, panel])

  // Before the first measurement the panel is transparent rather than hidden:
  // `visibility: hidden` would make the first item unfocusable, and both menus
  // focus it the moment they open.
  return pos
    ? { position: 'fixed', top: pos.top, left: pos.left }
    : { position: 'fixed', top: 0, left: 0, opacity: 0, pointerEvents: 'none' }
}
