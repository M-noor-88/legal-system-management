import { useEffect, useMemo, useRef, useState } from 'react'
import { Bell, Search, TriangleAlert, X } from 'lucide-react'
import { cn } from '@/lib/utils'

export type CatalogItem = { key: string; label: string; scoped: boolean }
export type CatalogGroup = { group: string; label: string; items: CatalogItem[] }
export type Grants = Record<string, 'all' | 'own'>

/**
 * Permissions whose holders also *receive* notifications (not just what they can
 * do). Today only receipt-registration: its holders form the "finance team" that
 * gets contract-approval/rejection and payment notifications. Keyed by
 * permission key → explanation.
 */
const NOTIFICATION_HINTS: Record<string, string> = {
  'finance.invoices.registerReceipt':
    'حاملو هذه الصلاحية يُشكّلون «الفريق المالي» ويستلمون إشعارات: اعتماد ورفض عقود الأتعاب، وتسجيل السداد.',
}

/**
 * A list permission (`x.viewAny`) without its record permission (`x.view`)
 * opens a list that shows nothing: since R0 every list is filtered through the
 * record permission's scope and fails closed. Returns the granted list keys
 * whose record key exists in the catalogue but is not granted.
 */
export function emptyListGrants(catalog: CatalogGroup[], grants: Grants): string[] {
  const known = new Set(catalog.flatMap((g) => g.items.map((i) => i.key)))

  return Object.keys(grants).filter((key) => {
    if (!key.endsWith('.viewAny')) return false
    const view = key.slice(0, -'Any'.length)
    return known.has(view) && !(view in grants)
  })
}

interface Props {
  catalog: CatalogGroup[]
  grants: Grants
  /** Read-only (the super role always holds everything). */
  disabled?: boolean
  onChange: (grants: Grants) => void
}

/**
 * Role → permission matrix. Each permission is a checkbox; a scoped one adds a
 * «الكل / الخاصة به» toggle once granted — for EVERY role: what the
 * administrator saves is what is stored (R1, no role is pinned by its key).
 */
export function PermissionMatrix({ catalog, grants, disabled = false, onChange }: Props) {
  const [query, setQuery] = useState('')
  const isGranted = (key: string) => disabled || key in grants
  const scopeOf = (key: string): 'all' | 'own' => (disabled ? 'all' : grants[key] ?? 'all')

  const term = query.trim()
  const groups = useMemo(() => {
    if (!term) return catalog
    return catalog
      .map((g) => ({ ...g, items: g.items.filter((i) => i.label.includes(term) || i.key.includes(term) || g.label.includes(term)) }))
      .filter((g) => g.items.length > 0)
  }, [catalog, term])

  const emptyLists = new Set(disabled ? [] : emptyListGrants(catalog, grants))
  const total = catalog.reduce((n, g) => n + g.items.length, 0)
  const granted = disabled ? total : Object.keys(grants).filter((k) => catalog.some((g) => g.items.some((i) => i.key === k))).length

  function toggle(key: string) {
    if (disabled) return
    const next = { ...grants }
    if (key in next) delete next[key]
    else next[key] = 'all'
    onChange(next)
  }

  /** Tick or untick every permission the group SHOWS (a search narrows it). */
  function toggleGroup(items: CatalogItem[], on: boolean) {
    if (disabled) return
    const next = { ...grants }
    for (const item of items) {
      if (on) next[item.key] ??= 'all'
      else delete next[item.key]
    }
    onChange(next)
  }

  function setScope(key: string, scope: 'all' | 'own') {
    if (disabled) return
    onChange({ ...grants, [key]: scope })
  }

  return (
    <div className="grid gap-3.5">
      <div className="flex flex-wrap items-center gap-3">
        <label className="relative min-w-[220px] flex-[1_1_280px]">
          <span className="sr-only">البحث في الصلاحيات</span>
          <Search aria-hidden="true" className="pointer-events-none absolute start-[11px] top-1/2 size-4 -translate-y-1/2 text-faint" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث عن صلاحية أو مجموعة…"
            className="h-[38px] w-full rounded-[9px] border border-line bg-white pe-9 ps-9 text-[13px] text-ink placeholder:text-faint focus:border-navy-700 focus:outline-none focus:ring-[3px] focus:ring-navy-800/12 [&::-webkit-search-cancel-button]:appearance-none"
          />
          {query && (
            <button type="button" onClick={() => setQuery('')} aria-label="مسح البحث" className="absolute end-2 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-md text-faint hover:bg-line-2 hover:text-navy-800">
              <X className="size-3.5" aria-hidden="true" />
            </button>
          )}
        </label>
        <span className="text-[12.5px] text-subtle" aria-live="polite">
          <b dir="ltr" className="tabular-nums text-ink-2">{granted}</b> من <b dir="ltr" className="tabular-nums text-ink-2">{total}</b> صلاحية ممنوحة
        </span>
      </div>

      {groups.length === 0 && <p className="rounded-xl border border-line-2 bg-surface-2 px-4 py-6 text-center text-[13px] text-subtle">لا صلاحية تطابق «{term}».</p>}

      {groups.map((group) => {
        const ticked = group.items.filter((i) => isGranted(i.key)).length
        const headingId = `pm-${group.group}`

        return (
          <section key={group.group} aria-labelledby={headingId} className="overflow-hidden rounded-xl border border-line bg-white">
            <div className="flex items-center justify-between gap-3 border-b border-line-2 bg-surface-2 px-4 py-2.5">
              <GroupCheckbox
                id={headingId}
                label={group.label}
                state={ticked === 0 ? 'none' : ticked === group.items.length ? 'all' : 'some'}
                disabled={disabled}
                onChange={(on) => toggleGroup(group.items, on)}
              />
              <span className="text-[11.5px] text-subtle"><span dir="ltr" className="tabular-nums">{ticked}/{group.items.length}</span></span>
            </div>

            <ul className="divide-y divide-line-2">
              {group.items.map((item) => {
                const on = isGranted(item.key)
                const emptyList = emptyLists.has(item.key)

                return (
                  <li key={item.key} className="px-4 py-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                      <div className="flex min-w-0 flex-wrap items-center gap-2">
                        <label className={cn('flex items-center gap-2.5', disabled ? 'cursor-default' : 'cursor-pointer')}>
                          <input
                            type="checkbox"
                            checked={on}
                            disabled={disabled}
                            onChange={() => toggle(item.key)}
                            className="size-4 rounded accent-navy-800 disabled:opacity-60"
                          />
                          <span className="text-[13.5px] text-ink">{item.label}</span>
                        </label>
                        <span className="font-mono text-[10.5px] text-faint" dir="ltr">{item.key}</span>
                        {NOTIFICATION_HINTS[item.key] && (
                          <span title={NOTIFICATION_HINTS[item.key]} className="inline-flex shrink-0 cursor-help items-center gap-1 rounded-full bg-gold-50 px-2 py-0.5 text-[10.5px] font-bold text-gold-700 ring-1 ring-inset ring-gold-200">
                            <Bell className="size-3" aria-hidden="true" />
                            يستلم إشعارات
                          </span>
                        )}
                      </div>

                      {item.scoped && on && (
                        <div role="group" aria-label={`نطاق «${item.label}»`} className="inline-flex overflow-hidden rounded-lg border border-line text-[11.5px]">
                          {(['all', 'own'] as const).map((s) => (
                            <button
                              key={s}
                              type="button"
                              disabled={disabled}
                              aria-pressed={scopeOf(item.key) === s}
                              onClick={() => setScope(item.key, s)}
                              className={cn(
                                'px-2.5 py-1 font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-gold-500/70 disabled:opacity-60',
                                scopeOf(item.key) === s ? 'bg-navy-800 text-white' : 'bg-white text-muted hover:bg-navy-25',
                              )}
                            >
                              {s === 'all' ? 'الكل' : 'الخاصة به'}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {emptyList && (
                      <p role="status" className="mt-1.5 flex items-start gap-1.5 text-[12px] font-semibold text-warning">
                        <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                        القائمة ستظهر فارغة: امنح صلاحية العرض المقابلة أيضاً، فكل قائمة تُصفّى بنطاق صلاحية العرض.
                      </p>
                    )}
                  </li>
                )
              })}
            </ul>
          </section>
        )
      })}
    </div>
  )
}

/** A group's «select all», with the mixed state a checkbox can show but not set from HTML. */
function GroupCheckbox({ id, label, state, disabled, onChange }: {
  id: string
  label: string
  state: 'none' | 'some' | 'all'
  disabled: boolean
  onChange: (on: boolean) => void
}) {
  const ref = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (ref.current) ref.current.indeterminate = state === 'some'
  }, [state])

  return (
    <label className={cn('flex items-center gap-2.5', disabled ? 'cursor-default' : 'cursor-pointer')}>
      <input
        ref={ref}
        type="checkbox"
        checked={state === 'all'}
        aria-checked={state === 'some' ? 'mixed' : state === 'all'}
        disabled={disabled}
        onChange={() => onChange(state !== 'all')}
        aria-label={`كل صلاحيات «${label}»`}
        className="size-4 rounded accent-navy-800 disabled:opacity-60"
      />
      <h3 id={id} className="text-[13.5px] font-bold text-navy-900">{label}</h3>
    </label>
  )
}
