import { useRef, type KeyboardEvent } from 'react'

/**
 * Keyboard behaviour of an ARIA radiogroup: one tab stop (the checked option,
 * or the first when none is), arrows move AND select. In RTL the next option is
 * to the left, so ArrowLeft/ArrowDown go forward, ArrowRight/ArrowUp back.
 */
export function useRovingRadio<V extends string>(values: V[], value: V | null | '', onChange: (v: V) => void) {
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const checkedIndex = values.indexOf(value as V)

  function props(index: number) {
    return {
      ref: (el: HTMLButtonElement | null) => { refs.current[index] = el },
      role: 'radio' as const,
      'aria-checked': index === checkedIndex,
      tabIndex: index === (checkedIndex === -1 ? 0 : checkedIndex) ? 0 : -1,
      onKeyDown: (e: KeyboardEvent<HTMLButtonElement>) => {
        const step = e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowRight' || e.key === 'ArrowUp' ? -1 : 0
        if (!step) return
        e.preventDefault()
        const next = (index + step + values.length) % values.length
        refs.current[next]?.focus()
        onChange(values[next])
      },
      onClick: () => onChange(values[index]),
    }
  }

  return props
}
