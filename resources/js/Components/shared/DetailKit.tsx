import { type ReactNode, useState } from 'react'
import { type Variants } from 'framer-motion'
import { Check, Copy, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatMoney } from '@/lib/contracts'

/**
 * DetailKit — the canonical premium design language for detail & form pages.
 * Mirrors the Hearings detail aesthetic (navy→gold, soft tone pills, gradient
 * hero, dotted canvas, staggered entrance). Used by both staff (AppLayout) and
 * portal (PortalLayout) pages; PortalKit re-exports these primitives.
 */

/* ── Design tokens ───────────────────────────────────────────────────────── */

/**
 * Card weights — three deliberate levels so hierarchy is readable without
 * labels. Reach for the lightest weight that still reads as a container:
 *
 *   CARD       primary   — required / identity-bearing content (border + shadow)
 *   CARD_SOFT  secondary — supporting content (border only, no shadow)
 *   CARD_QUIET tertiary  — optional content (tinted fill, hairline, no shadow)
 *
 * Using CARD for everything flattens the page — that is the failure mode this
 * scale exists to prevent.
 */
export const CARD =
  'rounded-xl border border-[#e3e8f0] bg-white shadow-[0_1px_3px_rgba(22,35,63,0.06),0_1px_2px_rgba(22,35,63,0.04)]'

export const CARD_SOFT = 'rounded-xl border border-[#e3e8f0] bg-white'

export const CARD_QUIET = 'rounded-xl border border-[#eef1f6] bg-[#fafbfd]'

export const DOTS = {
  backgroundImage: 'radial-gradient(circle at 1px 1px, rgba(22,35,63,0.025) 1px, transparent 0)',
  backgroundSize: '22px 22px',
}

/** Soft tone pairs (background + text). */
export const T = {
  info:    'bg-[#e6f0fb] text-[#2f76c4]',
  success: 'bg-[#e4f6ee] text-[#1f9d6b]',
  warning: 'bg-[#fdf3da] text-[#d39400]',
  danger:  'bg-[#fbe7e7] text-[#d24a4a]',
  neutral: 'bg-[#eef1f6] text-[#5b6677]',
  gold:    'bg-[#f6edd2] text-[#b8902a]',
}

const BTN_BASE =
  'inline-flex items-center justify-center gap-2 rounded-lg px-[18px] py-2.5 text-sm font-semibold transition-all duration-200 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#c9a227]/45 disabled:cursor-not-allowed disabled:opacity-60'

export const BTN = {
  primary: `${BTN_BASE} border border-transparent bg-[#1e2f54] text-white hover:-translate-y-px hover:bg-[#27406f] hover:shadow-[0_4px_16px_rgba(22,35,63,0.18)]`,
  gold:    `${BTN_BASE} border border-transparent bg-gradient-to-br from-[#c9a227] to-[#b8902a] text-[#16233f] hover:-translate-y-px hover:shadow-[0_6px_18px_rgba(201,162,39,0.4)]`,
  danger:  `${BTN_BASE} border border-transparent bg-[#d24a4a] text-white hover:bg-[#bb3e3e]`,
  ghost:   `${BTN_BASE} border border-[#e3e8f0] bg-white text-[#5b6677] hover:border-[#cfd6e2] hover:text-[#1e2f54]`,
}

/* Entrance choreography.
 *
 * Two tiers on purpose: RISE carries weight (heroes, primary sections), FADE is
 * for supporting content. Applying RISE to every block makes the whole page
 * bounce uniformly and reads as decoration rather than hierarchy.
 *
 * Both collapse to an instant state under `prefers-reduced-motion` — that is
 * handled globally by <MotionConfig reducedMotion="user"> in app.tsx. */
export const STACK: Variants = { animate: { transition: { staggerChildren: 0.07, delayChildren: 0.04 } } }
export const RISE: Variants = { initial: { opacity: 0, y: 14 }, animate: { opacity: 1, y: 0, transition: { duration: 0.35, ease: 'easeOut' } } }
export const FADE: Variants = { initial: { opacity: 0 }, animate: { opacity: 1, transition: { duration: 0.28, ease: 'easeOut' } } }

/* ── Formatting helpers ──────────────────────────────────────────────────── */
export function fmtDate(iso?: string | null): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('ar-SA', { year: 'numeric', month: 'long', day: 'numeric' })
}

export function fmtDateTime(iso?: string | null): string {
  if (!iso) return '—'
  const d = new Date(iso)
  return `${d.toLocaleDateString('ar-SA', { day: 'numeric', month: 'long', year: 'numeric' })} — ${d.toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' })}`
}

export function Money({ value, className }: { value: number | string; className?: string }) {
  return <span dir="ltr" className={cn('tabular-nums', className)}>{formatMoney(value)}</span>
}

/* ── Primitives ──────────────────────────────────────────────────────────── */

/** Dotted canvas that wraps page content. */
export function PageShell({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('px-5 pb-12 pt-6 sm:px-7 lg:px-8', className)} style={DOTS}>
      {children}
    </div>
  )
}

/** Soft pill badge with a leading currentColor dot. */
export function Badge({ tone, children }: { tone: string; children: ReactNode }) {
  return (
    <span className={cn('inline-flex items-center gap-[5px] rounded-full px-[11px] py-1 text-xs font-bold', tone)}>
      <span className="size-[7px] rounded-full bg-current" />
      {children}
    </span>
  )
}

/** Card header with an icon chip. */
export function CardHead({ icon, title, action, iconClass }: { icon: ReactNode; title: string; action?: ReactNode; iconClass?: string }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-[#e3e8f0] px-5 py-4">
      <div className="flex items-center gap-2.5">
        <span className={cn('grid size-8 place-items-center rounded-lg', iconClass ?? 'bg-[#16233f]/[0.06] text-[#27406f]')}>{icon}</span>
        <h3 className="text-[15.5px] font-bold text-[#1e2f54]">{title}</h3>
      </div>
      {action}
    </div>
  )
}

/** info-grid key/value pair. */
export function KV({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <div className="mb-[3px] text-[12.5px] text-[#8a94a6]">{label}</div>
      <div className="text-[14.5px] font-semibold text-[#1c2434]">{children}</div>
    </div>
  )
}

/** A titled content card with an accented icon — for proceedings, notes, terms. */
export function FieldCard({ icon, label, accent = T.neutral, children }: { icon: ReactNode; label: string; accent?: string; children: ReactNode }) {
  return (
    <div className="rounded-xl border border-[#e3e8f0] bg-[#fafbfd] p-4">
      <div className="mb-2 flex items-center gap-2">
        <span className={cn('grid size-7 place-items-center rounded-lg', accent)}>{icon}</span>
        <span className="text-[13px] font-bold text-[#1e2f54]">{label}</span>
      </div>
      <div className="whitespace-pre-line text-[14px] leading-[1.9] text-[#1c2434]">{children}</div>
    </div>
  )
}

/** Alert-style note strip. Pass a tone pair from `T`. */
export function InfoNote({ tone = T.info, icon, children }: { tone?: string; icon: ReactNode; children: ReactNode }) {
  return (
    <div className={cn('flex items-start gap-2.5 rounded-lg px-[15px] py-[13px] text-[13.5px] ring-1 ring-inset ring-black/[0.04]', tone)}>
      <span className="mt-px shrink-0">{icon}</span>
      <div className="leading-relaxed">{children}</div>
    </div>
  )
}

/** Page heading row (title + optional subtitle + actions). */
export function PageHead({ icon, title, subtitle, actions }: { icon: ReactNode; title: ReactNode; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 className="flex items-center gap-2.5 text-[23px] font-extrabold text-[#16233f]">
          <span className="text-[#c9a227]">{icon}</span>
          {title}
        </h1>
        {subtitle && <p className="mt-1.5 text-[13.5px] text-[#5b6677]">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2.5">{actions}</div>}
    </div>
  )
}

/** Navy gradient hero band with a gold icon badge. */
export function Hero({ icon, title, badges, aside }: { icon: ReactNode; title: ReactNode; badges?: ReactNode; aside?: ReactNode }) {
  return (
    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#16233f] via-[#1e2f54] to-[#27406f] p-6 shadow-[0_14px_36px_rgba(22,35,63,0.24)]">
      <div className="pointer-events-none absolute -right-20 -top-24 size-64 rounded-full bg-[radial-gradient(circle,rgba(201,162,39,0.22),transparent_70%)]" />
      <div className="pointer-events-none absolute -bottom-24 -left-16 size-64 rounded-full bg-[radial-gradient(circle,rgba(52,82,138,0.5),transparent_70%)]" />
      <div className="relative flex flex-wrap items-center gap-x-5 gap-y-4">
        <div className="grid size-16 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-[#dbb84e] to-[#b8902a] text-[#16233f] shadow-[0_10px_24px_rgba(201,162,39,0.45)] ring-1 ring-inset ring-white/25">
          {icon}
        </div>
        <div className="min-w-[200px] flex-1">
          <h2 className="text-xl font-extrabold text-white">{title}</h2>
          {badges && <div className="mt-2.5 flex flex-wrap gap-2">{badges}</div>}
        </div>
        {aside}
      </div>
    </div>
  )
}

/** A money figure aside for the hero (label + big number + currency). */
export function HeroAmount({ label, value, currency = 'ريال سعودي' }: { label: string; value: number | string; currency?: string }) {
  return (
    <div className="text-center text-white sm:border-s sm:border-white/15 sm:ps-5">
      <div className="text-[11px] text-white/60">{label}</div>
      <div dir="ltr" className="text-[28px] font-extrabold leading-tight text-white">{formatMoney(value)}</div>
      <div className="text-[11px] text-[#dbb84e]">{currency}</div>
    </div>
  )
}

/** Compact metric tile. */
export function StatCard({ icon, label, value, tone = T.neutral, hint }: { icon: ReactNode; label: string; value: ReactNode; tone?: string; hint?: ReactNode }) {
  return (
    <div className={cn(CARD, 'flex items-center gap-4 p-5')}>
      <span className={cn('grid size-12 shrink-0 place-items-center rounded-xl', tone)}>{icon}</span>
      <div className="min-w-0">
        <div className="text-[12.5px] text-[#8a94a6]">{label}</div>
        <div className="text-[22px] font-extrabold leading-tight text-[#16233f]">{value}</div>
        {hint && <div className="mt-0.5 text-[11.5px] text-[#8a94a6]">{hint}</div>}
      </div>
    </div>
  )
}

/* ── Record pages ────────────────────────────────────────────────────────────
 *
 * `RecordMasthead` is the successor to `Hero` for pages that present a single
 * record (a client file, a case, a contract). Hero is a metric-led marketing
 * band — gradient, glow, oversized badge — which suits a dashboard but reads as
 * generic SaaS on a legal record. A masthead instead behaves like the cover of
 * a physical file: a coloured spine, a classification eyebrow, the record's
 * name set large, and a registry strip for the identifiers staff actually copy.
 *
 * Hero remains correct for metric-led pages (portal dashboard). New record
 * pages should use RecordMasthead; existing ones migrate as they are touched.
 */

/** Compact letterspaced section label — deliberately lighter than CardHead so
 *  supporting panels don't compete with the primary card on the page. */
export function SectionLabel({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 px-5 pb-2 pt-4">
      <h3 className="text-[11px] font-bold tracking-[0.08em] text-[#5b6677]">{children}</h3>
      {action}
    </div>
  )
}

/** A value with a copy-to-clipboard affordance. Built for registry identifiers
 *  (VAT, commercial registration, national ID, invoice numbers) which staff
 *  transcribe onto outgoing documents constantly. Renders a dash when empty. */
export function CopyValue({ value, mono = true, ariaLabel }: { value?: string | null; mono?: boolean; ariaLabel: string }) {
  const [copied, setCopied] = useState(false)

  if (!value) return <span className="text-[15px] text-[#c2c9d6]">—</span>

  async function copy() {
    try {
      await navigator.clipboard.writeText(String(value))
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    } catch {
      /* clipboard blocked (insecure context / denied) — the value stays selectable */
    }
  }

  return (
    <span className="group/copy flex items-center gap-1.5">
      <span dir="ltr" className={cn('text-[15px] font-semibold text-[#1c2434]', mono && 'font-mono tracking-tight')}>
        {value}
      </span>
      <button
        type="button"
        onClick={copy}
        aria-label={copied ? 'تم النسخ' : `نسخ ${ariaLabel}`}
        className={cn(
          // Always rendered rather than hover-revealed: a hover-only affordance
          // is unreachable on the tablets this app is used on.
          // Resting colour is #8a94a6 (~3.06:1 on white) to clear the 3:1
          // non-text contrast floor for interactive controls; lighter greys fail it.
          'grid size-6 shrink-0 place-items-center rounded-md transition-colors',
          'text-[#8a94a6] hover:bg-[#eef1f6] hover:text-[#1e2f54] group-hover/copy:text-[#5b6677]',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1e2f54]/30',
          copied && 'text-[#1f9d6b] hover:text-[#1f9d6b] group-hover/copy:text-[#1f9d6b]',
        )}
      >
        {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
      </button>
    </span>
  )
}

/** Square status marker — squarer than `Badge` on purpose, so a masthead marker
 *  never reads as the same object as a pill inside a table row. */
export function Marker({ tone, children }: { tone: string; children: ReactNode }) {
  return (
    <span className={cn('inline-flex items-center gap-[6px] rounded-md px-2.5 py-1 text-[12px] font-bold', tone)}>
      <span className="size-[6px] rounded-full bg-current" />
      {children}
    </span>
  )
}

/** Single-proportion bar. Fills from the inline start, so it reads right-to-left
 *  in this RTL app without extra handling. */
export function Meter({ value, max, tone = 'bg-gradient-to-l from-[#27406f] to-[#16233f]' }: { value: number; max: number; tone?: string }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0
  return (
    <div
      className="h-1.5 w-full overflow-hidden rounded-full bg-[#eef1f6]"
      role="progressbar"
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={max}
    >
      <div className={cn('h-full rounded-full transition-[width] duration-500', tone)} style={{ width: `${pct}%` }} />
    </div>
  )
}

/**
 * File-cover header for a single record.
 *
 * `spine` paints the leading edge (right, in RTL) navy with a gold cap — the
 * visual cue of a tabbed file rather than a gradient banner.
 */
export function RecordMasthead({ icon, iconTone, eyebrow, title, markers, meta, actions, children }: {
  icon: ReactNode
  /** Tone pair for the icon tile — usually T.gold for organisations, navy tint otherwise. */
  iconTone?: string
  eyebrow: ReactNode
  title: ReactNode
  markers?: ReactNode
  meta?: ReactNode
  actions?: ReactNode
  /** Optional registry strip rendered under a hairline rule. */
  children?: ReactNode
}) {
  return (
    <div className={cn(CARD, 'relative overflow-hidden')}>
      {/* File spine — navy with a gold cap at the top */}
      <span aria-hidden="true" className="absolute inset-y-0 start-0 w-[3px] bg-[#1e2f54]" />
      <span aria-hidden="true" className="absolute start-0 top-0 h-14 w-[3px] bg-gradient-to-b from-[#dbb84e] to-[#b8902a]" />

      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4 p-5 ps-6">
        <div className="flex min-w-0 items-start gap-4">
          <span className={cn(
            'grid size-12 shrink-0 place-items-center rounded-xl',
            iconTone ?? 'bg-[#16233f]/[0.06] text-[#27406f]',
          )}>
            {icon}
          </span>
          <div className="min-w-0">
            <div className="text-[11.5px] font-bold tracking-[0.06em] text-[#b8902a]">{eyebrow}</div>
            <h1 className="mt-1 text-[26px] font-extrabold leading-tight text-[#16233f]">{title}</h1>
            {meta && <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-[#5b6677]">{meta}</div>}
          </div>
        </div>

        {/* `ms-auto` keeps this column on the inline END (left, in RTL) even
            when a long title pushes it onto its own row — without it the
            wrapped column fell back to the start, under the title. */}
        <div className="flex flex-col items-start gap-3 sm:ms-auto sm:items-end">
          {markers && <div className="flex flex-wrap gap-2 sm:justify-end">{markers}</div>}
          {actions && <div className="flex flex-wrap gap-2.5 sm:justify-end">{actions}</div>}
        </div>
      </div>

      {children && <div className="border-t border-[#eef1f6] bg-[#fafbfd] px-5 py-4 ps-6">{children}</div>}
    </div>
  )
}

/** Centered empty-state block. */
export function Empty({ icon, title, description }: { icon: ReactNode; title: string; description?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-14 text-center">
      <div className="mb-4 grid size-16 place-items-center rounded-2xl bg-gradient-to-br from-[#f6edd2] to-[#fbf6e6] text-[#b8902a] ring-1 ring-inset ring-[#c9a227]/20">
        {icon}
      </div>
      <div className="mb-1.5 text-[17px] font-bold text-[#1e2f54]">{title}</div>
      {description && <p className="mx-auto max-w-[420px] text-sm text-[#5b6677]">{description}</p>}
    </div>
  )
}

/* ── Form primitives ─────────────────────────────────────────────────────── */

/** A premium form section: icon-chip header + optional description over a body. */
export function FormSection({ icon, title, description, children, iconClass, action, className }: { icon: ReactNode; title: string; description?: string; children: ReactNode; iconClass?: string; action?: ReactNode; className?: string }) {
  return (
    <div className={cn(CARD, className)}>
      <div className="flex items-start justify-between gap-3 border-b border-[#e3e8f0] px-5 py-4">
        <div className="flex items-start gap-3">
          <span className={cn('grid size-9 shrink-0 place-items-center rounded-lg', iconClass ?? 'bg-[#16233f]/[0.06] text-[#27406f]')}>{icon}</span>
          <div className="min-w-0">
            <h3 className="text-[15.5px] font-bold text-[#1e2f54]">{title}</h3>
            {description && <p className="mt-0.5 text-[12.5px] text-[#8a94a6]">{description}</p>}
          </div>
        </div>
        {action}
      </div>
      <div className="p-5">{children}</div>
    </div>
  )
}

/** Sticky-feeling action bar for forms: premium submit + ghost cancel. */
export function FormActions({ submitLabel, submitIcon, processing, onCancel, cancelLabel = 'إلغاء', tone = 'primary' }: {
  submitLabel: string
  submitIcon?: ReactNode
  processing?: boolean
  onCancel?: () => void
  cancelLabel?: string
  tone?: 'primary' | 'gold'
}) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button type="submit" disabled={processing} className={tone === 'gold' ? BTN.gold : BTN.primary}>
        {processing ? <Loader2 className="size-4 animate-spin" /> : submitIcon}
        {submitLabel}
      </button>
      <button type="button" onClick={onCancel ?? (() => window.history.back())} className={BTN.ghost}>
        {cancelLabel}
      </button>
    </div>
  )
}
