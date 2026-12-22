import { useState, type ReactNode } from 'react'
import { Check, Copy } from 'lucide-react'
import { cn } from '@/lib/utils'
import { notify } from '@/lib/notify'
import { TONE } from '@/Components/dashboard/kit'
import type { ToneKey } from '@/lib/statuses'

/** A small copy-to-clipboard button. Always visible — hover-only is unreachable on a tablet. */
export function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false)

  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      notify.success(`نُسخ ${label}`)
      window.setTimeout(() => setCopied(false), 1500)
    } catch {
      // Clipboard blocked (insecure context / denied) — the value stays selectable.
      notify.error('تعذّر النسخ — حدّد النص وانسخه يدوياً')
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={copied ? 'تم النسخ' : `نسخ ${label}`}
      className="grid size-6 shrink-0 place-items-center rounded-md text-faint transition-colors hover:bg-line-2 hover:text-navy-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-500/70"
    >
      {copied ? <Check className="size-3.5 text-success" aria-hidden="true" /> : <Copy className="size-3.5" aria-hidden="true" />}
    </button>
  )
}

/** A status marker on a cover — squarer and larger than a list pill. */
export function Marker({ tone, children }: { tone: ToneKey; children: ReactNode }) {
  return (
    <span className={cn('inline-flex h-[26px] items-center gap-1.5 whitespace-nowrap rounded-[7px] px-2.5 text-[12px] font-bold', TONE[tone])}>
      <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
      {children}
    </span>
  )
}

export interface RegistryItem {
  label: string
  value: string | null | undefined
  /** `tel:` / `mailto:` — the value itself is the link. */
  href?: string
  /** Identifiers are monospace; an e-mail is not. */
  mono?: boolean
}

/**
 * The cover of a record — a physical file's: a navy spine with a gold cap, the
 * identity on one side and the status + actions on the other, and the registry
 * strip underneath with every identifier one tap from the clipboard.
 */
export function Masthead({ icon, figure, iconTone = 'navy', eyebrow, title, lead, meta, markers, actions, registry, children }: {
  icon?: ReactNode
  /** In place of the icon tile — a hearing sheet's calendar leaf. */
  figure?: ReactNode
  iconTone?: ToneKey
  eyebrow: ReactNode
  title: ReactNode
  /** Under the title, above the meta line — a case's party chips. */
  lead?: ReactNode
  /** The meta line under the title — each item an icon + text. */
  meta?: { icon: ReactNode; text: ReactNode; key: string }[]
  markers?: ReactNode
  actions?: ReactNode
  registry?: RegistryItem[]
  children?: ReactNode
}) {
  const shown = registry?.filter((r) => r.value) ?? []

  return (
    <header className="relative overflow-hidden rounded-xl border border-line bg-white shadow-card">
      <span aria-hidden="true" className="absolute inset-y-0 start-0 w-1 bg-navy-800" />
      <span aria-hidden="true" className="absolute start-0 top-0 h-[58px] w-1 bg-gradient-to-b from-gold-400 to-gold-600" />

      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4 py-[18px] pe-5 ps-6">
        <div className="flex min-w-0 flex-[1_1_320px] items-start gap-3.5">
          {figure ?? <span aria-hidden="true" className={cn('grid size-[50px] shrink-0 place-items-center rounded-xl [&>svg]:size-6', TONE[iconTone])}>{icon}</span>}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-[12px] font-bold text-gold-700">{eyebrow}</div>
            <h1 className="mt-1 break-words text-[20px] font-extrabold leading-[1.35] text-navy-900 md:text-[24px]">{title}</h1>
            {lead && <div className="mt-2.5">{lead}</div>}
            {meta && meta.length > 0 && (
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12.5px] text-muted">
                {meta.map((m) => (
                  <span key={m.key} className="inline-flex items-center gap-1.5 [&>svg]:size-3.5 [&>svg]:text-faint">{m.icon}{m.text}</span>
                ))}
              </div>
            )}
          </div>
        </div>

        {(markers || actions) && (
          <div className="flex flex-col items-start gap-3 md:ms-auto md:items-end">
            {markers && <div className="flex flex-wrap gap-1.5 md:justify-end">{markers}</div>}
            {actions && <div className="flex flex-wrap gap-2 md:justify-end print:hidden">{actions}</div>}
          </div>
        )}
      </div>

      {shown.length > 0 && (
        <dl className="grid grid-cols-[repeat(auto-fit,minmax(170px,1fr))] gap-x-7 gap-y-3 border-t border-line-2 bg-surface-2 py-3.5 pe-5 ps-6">
          {shown.map((r) => (
            <div key={r.label} className="min-w-0">
              <dt className="mb-0.5 text-[11.5px] font-bold text-muted">{r.label}</dt>
              <dd className="flex min-w-0 items-center gap-1.5 text-[14px] font-bold text-ink">
                {r.href ? (
                  <a href={r.href} dir="ltr" className={cn('truncate hover:text-navy-700 hover:underline', r.mono !== false && 'font-mono text-[13.5px] tracking-tight')}>{r.value}</a>
                ) : (
                  <span dir="ltr" className={cn('truncate', r.mono !== false && 'font-mono text-[13.5px] tracking-tight')}>{r.value}</span>
                )}
                <CopyButton value={String(r.value)} label={r.label} />
              </dd>
            </div>
          ))}
        </dl>
      )}

      {children}
    </header>
  )
}
