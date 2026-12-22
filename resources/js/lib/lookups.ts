import { usePage } from '@inertiajs/react'
import type { PageProps } from '@/types/inertia'

export interface LookupOption {
  value: string
  label: string
  color?: string | null
}

/** Semantic tone tokens (picked by the admin) → chip classes. Fallback = slate. */
export const LOOKUP_TONES: Record<string, string> = {
  slate:   'bg-slate-100 text-slate-600',
  blue:    'bg-[#e6f0fb] text-[#2f76c4]',
  emerald: 'bg-[#e4f6ee] text-[#1f9d6b]',
  violet:  'bg-[#f1ebfb] text-[#7c5cd6]',
  rose:    'bg-[#fbe7e7] text-[#d24a4a]',
  amber:   'bg-[#fdf3da] text-[#d39400]',
  gold:    'bg-[#f6edd2] text-[#b8902a]',
  sky:     'bg-sky-50 text-sky-700',
  indigo:  'bg-indigo-50 text-indigo-700',
}

const TONE_FALLBACK = 'bg-slate-100 text-slate-600'

export function toneClass(color?: string | null): string {
  return (color && LOOKUP_TONES[color]) || TONE_FALLBACK
}

/** All shared lookup groups (group => ordered options), server-provided. */
export function useLookups(): Record<string, LookupOption[]> {
  return (usePage<PageProps>().props.lookups ?? {}) as Record<string, LookupOption[]>
}

/**
 * Everything a page needs for one master-data group: the ordered options (for
 * <Select>s) and resolvers for the display label + tone. Degrades gracefully
 * when the payload is absent (label falls back to the raw value).
 */
export function useLookup(group: string) {
  const options = useLookups()[group] ?? []
  const byValue = new Map(options.map((o) => [o.value, o]))
  return {
    options,
    label: (value?: string | null) => (value != null ? byValue.get(value)?.label ?? value : '—'),
    tone:  (value?: string | null) => toneClass(value != null ? byValue.get(value)?.color : null),
  }
}
