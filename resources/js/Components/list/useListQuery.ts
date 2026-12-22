import { useCallback, useState } from 'react'
import { router } from '@inertiajs/react'

type Value = string | number | null | undefined

/**
 * The list-page round trip, extracted from Tasks/Index `apply()`.
 *
 * Every filter lives in the URL, so a pasted link reproduces the screen. A
 * change merges into the current filters, drops empty values (and values equal
 * to their default, so the URL stays readable), and always drops `page` — any
 * filter change invalidates the offset. The reload asks only for `only`, keeps
 * scroll and component state, and `fetching` dims the rows meanwhile: the rows
 * are already the right shape, and swapping them for a skeleton on every
 * keystroke strobes the table.
 */
export function useListQuery<F extends Record<string, Value>>(
  url: string,
  filters: F,
  { only, defaults = {} }: { only: string[]; defaults?: Partial<Record<keyof F, Value>> },
) {
  const [fetching, setFetching] = useState(false)

  const visit = useCallback((params: Record<string, string | number>) => {
    router.get(url, params, {
      preserveState: true,
      preserveScroll: true,
      replace: true,
      only,
      onStart: () => setFetching(true),
      onFinish: () => setFetching(false),
    })
  // `only` is a literal array at every call site — compare by content.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, only.join(',')])

  const apply = useCallback((next: Partial<Record<keyof F, Value>>) => {
    const merged: Record<string, Value> = { ...filters, ...next }
    const params: Record<string, string | number> = {}

    for (const [key, value] of Object.entries(merged)) {
      if (key === 'page' || value === null || value === undefined || value === '') continue
      if ((defaults as Record<string, Value>)[key] === value) continue
      params[key] = value
    }

    visit(params)
  }, [filters, defaults, visit])

  /** Reset every filter; `keep` survives (e.g. the page size). */
  const clear = useCallback((keep: Partial<Record<keyof F, Value>> = {}) => {
    apply(Object.fromEntries(Object.keys(filters).map((k) => [k, (keep as Record<string, Value>)[k] ?? null])) as Partial<Record<keyof F, Value>>)
  }, [apply, filters])

  return { apply, clear, fetching }
}
