import { cn } from '@/lib/utils'
import { useLookup } from '@/lib/lookups'

export interface PartyLite {
  name: string
  role: string
}

export interface DocketLine {
  /** The plaintiff side as a court roll names it. */
  left: { name: string; ours: boolean } | null
  right: { name: string; ours: boolean } | null
  /** Parties beyond the two names — never our own side (co-plaintiffs, a signatory). */
  more: PartyLite[]
}

/**
 * How a court roll names a case: «المدّعي ضد المدّعى عليه», plaintiff first
 * whoever our client is. Parties on our client's own side are not «more» — the
 * demo, like real files, records a company's signatory as a party beside it.
 */
export function docketLine(ours: string, clientRole: string, parties: PartyLite[]): DocketLine {
  const us = { name: ours, ours: true }
  const plaintiffs = parties.filter((p) => p.role === 'plaintiff')
  const defendants = parties.filter((p) => p.role === 'defendant')

  let left: DocketLine['left'] = null
  let right: DocketLine['right'] = null
  let shown: PartyLite | undefined

  if (clientRole === 'plaintiff') {
    left = us
    shown = defendants[0]
    right = shown ? { name: shown.name, ours: false } : null
  } else if (clientRole === 'defendant') {
    shown = plaintiffs[0]
    left = shown ? { name: shown.name, ours: false } : null
    right = us
  } else {
    left = us
    shown = plaintiffs[0] ?? defendants[0]
    right = shown ? { name: shown.name, ours: false } : null
  }

  const more = parties.filter((p) => p !== shown && p.role !== clientRole)

  return { left, right, more }
}

/** The compact one-line form, for rows and cards: «رواسي الخليج ضد الواجهة الذهبية + خبير». */
export function PartiesLine({ ours, clientRole, parties, className }: {
  ours: string
  clientRole: string
  parties: PartyLite[]
  className?: string
}) {
  const roles = useLookup('party_role')
  const { left, right, more } = docketLine(ours, clientRole, parties)

  const side = (p: NonNullable<DocketLine['left']>) => (
    <span className={cn(
      'min-w-0 truncate',
      p.ours && 'font-bold text-ink before:me-[5px] before:inline-block before:size-1.5 before:rounded-full before:bg-gold-500 before:align-middle',
    )}>
      {p.ours && <span className="sr-only">موكّلنا: </span>}
      {p.name}
    </span>
  )

  return (
    <div className={cn('flex min-w-0 items-center gap-1.5 text-[12.5px] text-ink-2', className)}>
      {left && side(left)}
      {left && right && <span className="shrink-0 text-[11px] font-extrabold text-faint">ضد</span>}
      {right && side(right)}
      {more.length > 0 && (
        <span
          title={more.map((p) => `${roles.label(p.role)}: ${p.name}`).join('، ')}
          className="shrink-0 rounded-full bg-line-2 px-1.5 text-[11px] leading-[17px] text-subtle"
        >
          + {more.length === 1 ? roles.label(more[0].role) : <span dir="ltr">{more.length}</span>}
        </span>
      )}
    </div>
  )
}

/** The full form, for a case or hearing cover: one chip per party, our client marked. */
export function PartyChips({ ours, clientRole, parties }: {
  ours: string
  clientRole: string
  parties: PartyLite[]
}) {
  const partyRoles = useLookup('party_role')
  const clientRoles = useLookup('client_role')

  type Chip = { key: string; role: string; name: string; ours: boolean }
  const all: Chip[] = [
    { key: 'ours', role: clientRoles.label(clientRole), name: ours, ours: true },
    ...parties.map((p, i) => ({ key: `p${i}`, role: partyRoles.label(p.role), name: p.name, ours: false })),
  ]
  const roleOf = (c: Chip, i: number) => (c.ours ? clientRole : parties[i - 1]?.role)
  const indexed = all.map((c, i) => ({ c, r: roleOf(c, i) }))
  const plaintiffs = indexed.filter((x) => x.r === 'plaintiff').map((x) => x.c)
  const defendants = indexed.filter((x) => x.r === 'defendant').map((x) => x.c)
  const others = indexed.filter((x) => x.r !== 'plaintiff' && x.r !== 'defendant').map((x) => x.c)

  const chip = (c: Chip) => (
    <span key={c.key} className={cn(
      'inline-flex min-w-0 items-center gap-2 rounded-[10px] border py-[5px] pe-2.5 ps-3',
      c.ours ? 'border-gold-200 bg-gold-50' : 'border-line bg-surface-2',
    )}>
      <span className={cn('shrink-0 whitespace-nowrap text-[11px] font-extrabold', c.ours ? 'text-gold-700' : 'text-muted')}>{c.role}</span>
      <span className="truncate text-[13.5px] font-bold text-ink">{c.name}</span>
      {c.ours && <span className="rounded-full bg-gold-400 px-1.5 text-[10.5px] font-extrabold leading-[17px] text-navy-900">موكّلنا</span>}
    </span>
  )

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      {plaintiffs.map(chip)}
      {plaintiffs.length > 0 && defendants.length > 0 && <span className="text-[12px] font-extrabold text-faint">ضد</span>}
      {defendants.map(chip)}
      {others.map(chip)}
    </div>
  )
}
