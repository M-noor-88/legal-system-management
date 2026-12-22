import { useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { router, usePage } from '@inertiajs/react'
import type { LucideIcon } from 'lucide-react'
import { Briefcase, Building2, Clock, CornerDownLeft, Loader2, Receipt, Scale, Search, SearchX, UserRound } from 'lucide-react'
import { cn } from '@/lib/utils'
import { usePermissions } from '@/lib/permissions'
import { CREATE_ACTIONS, NAV_GROUPS } from '@/config/navigation'
import type { PageProps } from '@/types/inertia'

/* ── Server contract (SearchController) ─────────────────────────────────── */

type Tone = 'success' | 'warning' | 'danger' | 'info' | 'neutral'

export interface SearchRecord {
  id: string
  code: string | null
  title: string
  subtitle: string
  status: { label: string; tone: Tone } | null
  href: string
  icon?: 'company' | 'person'
}

type RecordKey = 'cases' | 'clients' | 'invoices' | 'requests'

export interface SearchGroup {
  key: RecordKey
  label: string
  items: SearchRecord[]
}

/* ── Local model ────────────────────────────────────────────────────────── */

interface Option {
  key: string
  kind: 'page' | 'action' | 'record'
  title: string
  subtitle?: string
  code?: string | null
  status?: { label: string; tone: Tone } | null
  href: string
  icon: LucideIcon
  /** Extra words a page answers to (navigation keywords + its group). */
  keywords?: string
  /** For records: which group, so a pick can be remembered as «recent». */
  group?: RecordKey
  record?: SearchRecord
}

interface Section {
  label: string
  options: Option[]
}

type Scope = 'all' | RecordKey | 'pages'

const SCOPES: { key: Scope; label: string; permission: string | null }[] = [
  { key: 'all',      label: 'الكل',               permission: null },
  { key: 'cases',    label: 'القضايا',            permission: 'cases.viewAny' },
  { key: 'clients',  label: 'العملاء',            permission: 'clients.viewAny' },
  { key: 'invoices', label: 'الفواتير',           permission: 'finance.invoices.viewAny' },
  { key: 'requests', label: 'الطلبات',            permission: 'advisory.requests.viewAny' },
  { key: 'pages',    label: 'الصفحات والإجراءات', permission: null },
]

const RECORD_ICONS: Record<RecordKey, LucideIcon> = {
  cases: Scale, clients: Building2, invoices: Receipt, requests: Briefcase,
}

const TONE_CLASS: Record<Tone, string> = {
  success: 'bg-success-soft text-success',
  warning: 'bg-warning-soft text-warning',
  danger:  'bg-danger-soft text-danger',
  info:    'bg-info-soft text-info',
  neutral: 'bg-line-2 text-ink-2',
}

const MIN_QUERY = 2
const DEBOUNCE_MS = 220
const RECENT_LIMIT = 5

/* ── Arabic-aware folding (mirrors SearchController::fold) ──────────────── */

const DIACRITIC = /[ً-ٰٟـ]/

/** Folded text plus, for each folded char, its index in the original. */
function foldMap(src: string): { out: string; map: number[] } {
  let out = ''
  const map: number[] = []
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]
    if (DIACRITIC.test(ch)) continue
    const folded = ch.toLowerCase()
      .replace(/[أإآٱ]/, 'ا').replace('ة', 'ه').replace('ى', 'ي')
    out += folded
    map.push(i)
  }
  return { out, map }
}

export const fold = (s: string): string => foldMap(s).out

function Highlight({ text, q }: { text: string; q: string }) {
  if (!q) return <>{text}</>
  const { out, map } = foldMap(text)
  const at = out.indexOf(q)
  if (at < 0) return <>{text}</>
  const a = map[at], b = map[at + q.length - 1] + 1
  return (
    <>
      {text.slice(0, a)}
      <mark className="rounded-[3px] bg-gold-100 px-px text-inherit">{text.slice(a, b)}</mark>
      {text.slice(b)}
    </>
  )
}

function score(q: string, title: string, extra = ''): number {
  if (!q) return 1
  const t = fold(title)
  if (t.startsWith(q)) return 80
  if (t.split(/\s+/).some((w) => w.startsWith(q))) return 70
  if (t.includes(q)) return 60
  if (fold(extra).includes(q)) return 40
  return 0
}

/* ── Recent records (per account, in this browser) ──────────────────────── */

function recentKey(userId: string): string {
  return `lcms.search.recent.${userId}`
}

function readRecent(userId: string): Option[] {
  try {
    const raw = window.localStorage.getItem(recentKey(userId))
    const rows = raw ? (JSON.parse(raw) as { group: RecordKey; record: SearchRecord }[]) : []
    return rows
      .filter((r) => r && r.record && typeof r.record.href === 'string' && RECORD_ICONS[r.group])
      .map((r) => recordOption(r.group, r.record))
  } catch {
    return []
  }
}

function rememberRecent(userId: string, group: RecordKey, record: SearchRecord): void {
  try {
    const raw = window.localStorage.getItem(recentKey(userId))
    const rows = raw ? (JSON.parse(raw) as { group: RecordKey; record: SearchRecord }[]) : []
    const next = [{ group, record }, ...rows.filter((r) => r?.record?.href !== record.href)].slice(0, RECENT_LIMIT)
    window.localStorage.setItem(recentKey(userId), JSON.stringify(next))
  } catch {
    /* not remembered — the pick still opens */
  }
}

function recordOption(group: RecordKey, r: SearchRecord): Option {
  return {
    key: `${group}:${r.id}`,
    kind: 'record',
    title: r.title,
    subtitle: r.subtitle,
    code: r.code,
    status: r.status,
    href: r.href,
    icon: group === 'clients' && r.icon === 'person' ? UserRound : RECORD_ICONS[group],
    group,
    record: r,
  }
}

/* ── Component ──────────────────────────────────────────────────────────── */

/**
 * The global search (Ctrl+K / «/»): pages, create actions and records in one
 * keyboard-first list.
 *
 * Pages and actions are matched here from the navigation config and the user's
 * permissions; records come from `GET /search`, debounced, with the in-flight
 * request aborted when the query moves on. Scopes the user cannot see are not
 * offered. Tab cycles the scope, ↑↓ move, Enter opens, Esc closes.
 */
export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { auth } = usePage<PageProps>().props
  const userId = auth.user?.id ?? 'anon'
  const { can } = usePermissions()

  const [query, setQuery] = useState('')
  const [scope, setScope] = useState<Scope>('all')
  const [active, setActive] = useState(0)
  const [groups, setGroups] = useState<SearchGroup[]>([])
  const [status, setStatus] = useState<'idle' | 'loading' | 'error'>('idle')
  const [errorText, setErrorText] = useState('')
  const [recent, setRecent] = useState<Option[]>([])
  const [retry, setRetry] = useState(0)

  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const returnFocus = useRef<HTMLElement | null>(null)
  const abort = useRef<AbortController | null>(null)
  const listId = useId()
  const optionId = (i: number) => `${listId}-opt-${i}`

  const scopes = SCOPES.filter((s) => s.permission === null || can(s.permission))
  const q = fold(query.trim())

  /* Open / close bookkeeping */
  useEffect(() => {
    if (!open) return

    returnFocus.current = document.activeElement as HTMLElement | null
    setQuery('')
    setScope('all')
    setActive(0)
    setGroups([])
    setStatus('idle')
    setRecent(readRecent(userId))

    const t = window.setTimeout(() => inputRef.current?.focus(), 0)

    return () => {
      window.clearTimeout(t)
      abort.current?.abort()
      returnFocus.current?.focus?.()
    }
  }, [open, userId])

  /* Records from the server, debounced */
  const wantsRecords = scope !== 'pages' && q.length >= MIN_QUERY

  useEffect(() => {
    if (!open) return

    abort.current?.abort()

    if (!wantsRecords) {
      setGroups([])
      setStatus('idle')
      return
    }

    setStatus('loading')
    const controller = new AbortController()
    abort.current = controller

    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(`/search?q=${encodeURIComponent(query.trim())}`, {
          headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
          credentials: 'same-origin',
          signal: controller.signal,
        })

        if (!res.ok) {
          setErrorText(
            res.status === 401 || res.status === 419 ? 'انتهت الجلسة — أعد تحميل الصفحة ثم حاول مجدداً.'
              : res.status === 429 ? 'محاولات بحث كثيرة في وقت قصير — انتظر لحظة ثم أعد المحاولة.'
              : 'تعذّر البحث الآن.',
          )
          setStatus('error')
          return
        }

        const body = (await res.json()) as { groups?: SearchGroup[] }
        setGroups(Array.isArray(body.groups) ? body.groups : [])
        setStatus('idle')
      } catch (e) {
        if ((e as Error)?.name === 'AbortError') return
        setErrorText('تعذّر البحث الآن — تحقّق من الاتصال.')
        setStatus('error')
      }
    }, DEBOUNCE_MS)

    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  // `query` is read inside; `q`/`wantsRecords` already change with it.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, q, wantsRecords, retry])

  /* Local pages and actions */
  const pages = useMemo<Option[]>(() => NAV_GROUPS.flatMap((g) => g.items
    .filter((i) => i.permission === null || can(i.permission))
    .map((i) => ({
      key: `page:${i.key}`, kind: 'page' as const, title: i.label, subtitle: g.label,
      href: i.href, icon: i.icon, keywords: `${i.keywords ?? ''} ${g.label}`,
    }))), [can])

  const actions = useMemo<Option[]>(() => CREATE_ACTIONS
    .filter((a) => a.permissions.every((p) => can(p)))
    .map((a) => ({ key: `action:${a.key}`, kind: 'action' as const, title: a.label, subtitle: 'إنشاء', href: a.href, icon: a.icon })), [can])

  const sections = useMemo<Section[]>(() => {
    const rank = (opts: Option[], limit: number) => opts
      .map((o) => [o, score(q, o.title, o.keywords ?? o.subtitle ?? '')] as const)
      .filter(([, s]) => s > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit)
      .map(([o]) => o)

    const out: Section[] = []

    if (!q) {
      if (scope === 'all') {
        if (recent.length) out.push({ label: 'فُتحت مؤخراً', options: recent })
        if (actions.length) out.push({ label: 'إجراءات سريعة', options: actions.slice(0, 5) })
        out.push({ label: 'انتقال إلى صفحة', options: pages.slice(0, 6) })
      } else if (scope === 'pages') {
        if (actions.length) out.push({ label: 'إجراءات', options: actions })
        out.push({ label: 'صفحات', options: pages })
      }
      return out.filter((s) => s.options.length)
    }

    if (scope === 'all' || scope === 'pages') {
      out.push({ label: 'إجراءات', options: rank(actions, scope === 'all' ? 3 : 20) })
      out.push({ label: 'صفحات', options: rank(pages, scope === 'all' ? 4 : 30) })
    }

    for (const g of groups) {
      if (scope === 'all' || scope === g.key) {
        out.push({ label: g.label, options: g.items.map((r) => recordOption(g.key, r)) })
      }
    }

    // Records the server returned outrank a fuzzy page match on a typed number.
    const filled = out.filter((s) => s.options.length)
    return filled.sort((a, b) => sectionRank(b) - sectionRank(a))

    function sectionRank(s: Section): number {
      const first = s.options[0]
      if (first.kind === 'record') {
        const exactCode = first.code && fold(first.code) === q
        return exactCode ? 100 : 50
      }
      return score(q, first.title, first.keywords ?? '')
    }
  }, [q, scope, recent, actions, pages, groups])

  const flat = useMemo(() => sections.flatMap((s) => s.options), [sections])

  // Keep the highlighted row inside the list as it changes.
  useEffect(() => {
    setActive((a) => (flat.length === 0 ? 0 : Math.min(a, flat.length - 1)))
  }, [flat.length])

  useEffect(() => {
    const el = document.getElementById(optionId(active))
    if (el && typeof el.scrollIntoView === 'function') el.scrollIntoView({ block: 'nearest' })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active])

  const choose = useCallback((option: Option | undefined) => {
    if (!option) return
    if (option.kind === 'record' && option.group && option.record) {
      rememberRecent(userId, option.group, option.record)
    }
    onClose()
    router.visit(option.href)
  }, [onClose, userId])

  function cycleScope(dir: 1 | -1) {
    const i = scopes.findIndex((s) => s.key === scope)
    const next = scopes[(i + dir + scopes.length) % scopes.length]
    setScope(next.key)
    setActive(0)
  }

  function onInputKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault()
        if (flat.length) setActive((a) => (a + 1) % flat.length)
        break
      case 'ArrowUp':
        e.preventDefault()
        if (flat.length) setActive((a) => (a - 1 + flat.length) % flat.length)
        break
      case 'Home':
        if (flat.length && !query) { e.preventDefault(); setActive(0) }
        break
      case 'End':
        if (flat.length && !query) { e.preventDefault(); setActive(flat.length - 1) }
        break
      case 'Enter':
        e.preventDefault()
        choose(flat[active])
        break
      case 'Tab':
        e.preventDefault()
        cycleScope(e.shiftKey ? -1 : 1)
        break
    }
  }

  function onDialogKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      onClose()
      return
    }
    // The input is the only Tab stop; a click may have focused a scope chip.
    if (e.key === 'Tab' && e.target !== inputRef.current) {
      e.preventDefault()
      inputRef.current?.focus()
    }
  }

  if (!open || typeof document === 'undefined') return null

  const recordScope = scope !== 'all' && scope !== 'pages'
  let body: ReactNode

  if (flat.length > 0) {
    let index = -1
    body = sections.map((s) => (
      <div key={s.label} role="presentation">
        <div role="presentation" className="flex items-center justify-between px-2.5 pb-1 pt-2.5 text-[11.5px] font-bold text-muted">
          <span>{s.label}</span>
          <span dir="ltr" className="tabular-nums">{s.options.length}</span>
        </div>
        {s.options.map((o) => {
          index += 1
          const i = index
          const Icon = o.icon
          const selected = i === active
          return (
            <div
              key={o.key}
              id={optionId(i)}
              role="option"
              aria-selected={selected}
              onMouseMove={() => { if (!selected) setActive(i) }}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(o)}
              className={cn(
                'relative grid cursor-pointer grid-cols-[32px_minmax(0,1fr)_auto] items-center gap-2.5 rounded-[9px] px-2.5 py-2',
                selected && 'bg-navy-50 before:absolute before:inset-y-2 before:start-0 before:w-[3px] before:rounded-full before:bg-gold-500',
              )}
            >
              <span className="grid size-8 place-items-center rounded-lg border border-line-2 bg-surface-2 text-navy-700">
                <Icon className="size-4" aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="flex min-w-0 items-center gap-2 text-[13.5px] font-semibold text-ink">
                  {o.code && (
                    <span dir="ltr" className="shrink-0 rounded-[5px] border border-line bg-navy-25 px-1.5 font-mono text-[11.5px] font-semibold leading-[18px] text-navy-800">
                      <Highlight text={o.code} q={q} />
                    </span>
                  )}
                  <span className="truncate"><Highlight text={o.title} q={q} /></span>
                </span>
                {o.subtitle && (
                  <span className="block truncate text-[12px] text-subtle"><Highlight text={o.subtitle} q={o.kind === 'record' ? q : ''} /></span>
                )}
              </span>
              <span className="flex items-center gap-2">
                {o.status && (
                  <span className={cn('inline-flex h-[22px] items-center gap-1.5 whitespace-nowrap rounded-full px-2 text-[11.5px] font-bold', TONE_CLASS[o.status.tone] ?? TONE_CLASS.neutral)}>
                    <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
                    {o.status.label}
                  </span>
                )}
                <CornerDownLeft className={cn('size-4 text-faint', !selected && 'opacity-0')} aria-hidden="true" />
              </span>
            </div>
          )
        })}
      </div>
    ))
  } else if (status === 'loading') {
    body = <Note icon={<Loader2 className="size-5 animate-spin" aria-hidden="true" />} title="جارٍ البحث…" />
  } else if (status === 'error') {
    body = (
      <Note icon={<SearchX className="size-5" aria-hidden="true" />} title={errorText}>
        <button
          type="button"
          onClick={() => setRetry((n) => n + 1)}
          onMouseDown={(e) => e.preventDefault()}
          className="mt-2 text-[12.5px] font-bold text-navy-700 underline underline-offset-4"
        >
          إعادة المحاولة
        </button>
      </Note>
    )
  } else if (recordScope && q.length < MIN_QUERY) {
    body = <Note icon={<Search className="size-5" aria-hidden="true" />} title="اكتب حرفين على الأقل للبحث." />
  } else if (q) {
    body = (
      <Note icon={<SearchX className="size-5" aria-hidden="true" />} title={`لا نتائج لـ «${query.trim()}»`}>
        <span className="mt-1 block text-[12.5px] text-subtle">جرّب رقم القضية مثل <span dir="ltr" className="font-mono">C-0001</span> أو جزءاً من اسم العميل، أو غيّر النطاق.</span>
      </Note>
    )
  } else {
    body = <Note icon={<Clock className="size-5" aria-hidden="true" />} title="ابدأ الكتابة للبحث." />
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[80] flex items-start justify-center bg-navy-950/40 px-4 pb-4 pt-[10vh]"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="البحث في النظام"
        onKeyDown={onDialogKeyDown}
        dir="rtl"
        className="flex max-h-[min(640px,82vh)] w-full max-w-[680px] flex-col overflow-hidden rounded-[14px] border border-line bg-white shadow-pop"
      >
        <div className="flex h-14 shrink-0 items-center gap-2.5 border-b border-line-2 px-4">
          {status === 'loading'
            ? <Loader2 className="size-[18px] shrink-0 animate-spin text-gold-600" aria-hidden="true" />
            : <Search className="size-[18px] shrink-0 text-gold-600" aria-hidden="true" />}
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => { setQuery(e.target.value); setActive(0) }}
            onKeyDown={onInputKeyDown}
            type="text"
            autoComplete="off"
            spellCheck={false}
            maxLength={100}
            placeholder="ابحث برقم قضية، اسم عميل، رقم فاتورة أو طلب… أو اكتب اسم صفحة"
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={flat.length ? optionId(active) : undefined}
            aria-label="نص البحث"
            className="h-full min-w-0 flex-1 bg-transparent text-[15px] text-ink outline-none placeholder:text-faint"
          />
          <kbd className="shrink-0 rounded-[5px] border border-b-2 border-line bg-white px-1.5 font-mono text-[10.5px] leading-4 text-muted">Esc</kbd>
        </div>

        <div role="group" aria-label="نطاق البحث" className="flex shrink-0 gap-1.5 overflow-x-auto border-b border-line-2 px-3 py-2">
          {scopes.map((s) => (
            <button
              key={s.key}
              type="button"
              aria-pressed={scope === s.key}
              onClick={() => { setScope(s.key); setActive(0); inputRef.current?.focus() }}
              className={cn(
                'h-7 shrink-0 whitespace-nowrap rounded-full border px-3 text-[12px] font-semibold transition-colors',
                scope === s.key
                  ? 'border-navy-800 bg-navy-800 text-white'
                  : 'border-line text-muted hover:border-[#cfd6e2] hover:text-navy-800',
              )}
            >
              {s.label}
            </button>
          ))}
        </div>

        <div ref={listRef} id={listId} role="listbox" aria-label="النتائج" className="min-h-0 flex-1 overflow-y-auto px-1.5 pb-2 pt-1">
          {body}
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-1 border-t border-line-2 bg-surface-2 px-3.5 py-2 text-[11.5px] text-muted">
          <span className="inline-flex items-center gap-1"><Kbd>↑</Kbd><Kbd>↓</Kbd> تنقّل</span>
          <span className="inline-flex items-center gap-1"><Kbd>Enter</Kbd> فتح</span>
          <span className="inline-flex items-center gap-1"><Kbd>Tab</Kbd> تبديل النطاق</span>
          <span className="ms-auto">النتائج ضمن صلاحياتك فقط</span>
        </div>
      </div>
    </div>,
    document.body,
  )
}

function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="rounded-[5px] border border-b-2 border-line bg-white px-1.5 font-mono text-[10.5px] leading-4 text-muted">{children}</kbd>
}

function Note({ icon, title, children }: { icon: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div role="presentation" className="flex flex-col items-center px-5 py-9 text-center text-muted">
      <span className="mb-2 text-faint">{icon}</span>
      <span className="text-[13.5px] font-bold text-navy-900">{title}</span>
      {children}
    </div>
  )
}
