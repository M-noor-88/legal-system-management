import type * as ReactNS from 'react'

export interface SentForm {
  calls: { method: string; url: string; payload: Record<string, unknown>; options?: Record<string, unknown> }[]
}

/**
 * A `useForm` that really holds state — typing, picking and resetting can be
 * tested — and records what each submit would send (after `transform()`).
 * For use inside a `vi.mock('@inertiajs/react', …)` factory, which must import
 * React itself: `statefulUseForm(await import('react'), sent)`.
 */
export function statefulUseForm(React: typeof ReactNS, sent: SentForm) {
  return function useForm<T extends Record<string, unknown>>(initial: T) {
    const [data, setState] = React.useState<T>(initial)
    const transform = React.useRef((d: T) => d as unknown)
    const record = (method: string) => (url: string, options?: Record<string, unknown>) =>
      sent.calls.push({ method, url, payload: transform.current(data) as Record<string, unknown>, options })

    return {
      data,
      setData: (key: unknown, value?: unknown) => {
        if (typeof key === 'function') setState(key as (d: T) => T)
        else if (typeof key === 'object' && key !== null) setState(key as T)
        else setState((d) => ({ ...d, [key as string]: value }))
      },
      errors: {} as Partial<Record<keyof T, string>>,
      processing: false,
      transform: (fn: (d: T) => unknown) => { transform.current = fn },
      reset: () => setState(initial),
      clearErrors: () => {},
      post: record('post'),
      put: record('put'),
      patch: record('patch'),
      delete: record('delete'),
    }
  }
}
