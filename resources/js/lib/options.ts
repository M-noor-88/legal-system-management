import type { ComboOption } from '@/Components/form/Combobox'

/** The kinds of record a picker can search for on the server (OptionsController). */
export type OptionType = 'clients' | 'cases' | 'requests'

/**
 * A `search` function for <Combobox search={…}>: asks GET /options/{type}
 * for one page of matches, scoped on the server exactly like the list screen.
 *
 *   <Combobox search={searchOptions('cases', { open: true })} … />
 */
export function searchOptions(type: OptionType, params: { open?: boolean } = {}) {
  return async (query: string, signal: AbortSignal): Promise<ComboOption[]> => {
    const qs = new URLSearchParams()
    if (query) qs.set('q', query)
    if (params.open) qs.set('open', '1')

    const res = await fetch(`/options/${type}?${qs.toString()}`, {
      signal,
      headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
      credentials: 'same-origin',
    })
    if (!res.ok) throw new Error(`options ${type}: ${res.status}`)

    const body = (await res.json()) as { data: Array<{ value: string; label: string; sub: string | null }> }
    return body.data.map((o) => ({ value: o.value, label: o.label, sub: o.sub ?? undefined }))
  }
}
